import type { NutritionContext } from '../../shared/types.js'
import type { SpInjectedContext, SpInjectedFact } from './sp-types.js'

function createEmptyContext(): NutritionContext {
  return {
    currentGoal: '',
    currentTask: '',
    age: '',
    gender: '',
    lifeStage: '',
    bodyState: '',
    dietaryPattern: '',
    supplements: '',
    conditions: '',
    medications: '',
    allergies: '',
    city: '',
    timezone: '',
    localTime: '',
    season: '',
    familyContext: '',
    workContext: '',
    planVersion: '',
    planStatus: '',
    adoptedActions: '',
    observedResults: '',
    confirmedMemories: '',
    revokedFacts: '',
  }
}

const SEASON_LABELS: Record<string, string> = {
  spring: '春季',
  summer: '夏季',
  autumn: '秋季',
  fall: '秋季',
  winter: '冬季',
}

const SEX_LABELS: Record<string, string> = {
  female: '女',
  male: '男',
  woman: '女',
  man: '男',
  other: '其他',
}

/** Profile keys the mapper knows how to place into NutritionContext. */
export const MAPPED_PROFILE_KEYS = [
  'age',
  'sex',
  'gender',
  'city',
  'goals',
  'family',
  'work',
  'supplements',
  'dietPattern',
  'budget',
  'risks',
  'revoked',
  'conditions',
  'medications',
  'allergies',
  'lifeStage',
  'bodyState',
] as const

export interface SpContextMappingResult {
  context: NutritionContext
  mappedProfileKeys: string[]
  unmappedProfileKeys: string[]
  mustConsumeLines: string[]
  hasImageFixtures: boolean
}

function isUsableFact(fact: SpInjectedFact | undefined): boolean {
  if (!fact) return false
  if (fact.status === 'unknown') return false
  if (fact.value === null || fact.value === undefined) return false
  if (Array.isArray(fact.value) && fact.value.length === 0) return false
  if (typeof fact.value === 'string' && !fact.value.trim()) return false
  return true
}

function formatValue(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (Array.isArray(value)) {
    return value
      .map((item) => formatValue(item))
      .filter(Boolean)
      .join('；')
  }
  if (typeof value === 'object') {
    return JSON.stringify(value)
  }
  return String(value)
}

function readFact(profile: Record<string, SpInjectedFact>, key: string): string {
  const fact = profile[key]
  if (!isUsableFact(fact)) return ''
  return formatValue(fact.value)
}

function readSex(profile: Record<string, SpInjectedFact>): string {
  const raw = readFact(profile, 'sex') || readFact(profile, 'gender')
  if (!raw) return ''
  return SEX_LABELS[raw.toLowerCase()] ?? raw
}

function formatSeason(systemTime: SpInjectedContext['systemTime']): string {
  const seasonKey = systemTime.season?.trim().toLowerCase() ?? ''
  const seasonLabel = SEASON_LABELS[seasonKey] ?? systemTime.season
  const solar = systemTime.solarTerm?.trim()
  if (seasonLabel && solar) return `${seasonLabel}（${solar}）`
  return seasonLabel || solar || ''
}

function taskFromHypothesis(context: SpInjectedContext): string {
  const hypothesis = context.taskHypothesis
  if (!hypothesis) return ''
  if (
    'value' in hypothesis &&
    hypothesis.value &&
    typeof hypothesis.value === 'object'
  ) {
    const taskType = (hypothesis.value as { taskType?: string }).taskType
    if (taskType?.trim()) return taskType.trim()
  }
  if ('taskType' in hypothesis && typeof hypothesis.taskType === 'string') {
    return hypothesis.taskType.trim()
  }
  return ''
}

function joinLines(lines: Array<string | null | undefined>): string {
  return lines
    .filter((line): line is string => typeof line === 'string' && Boolean(line.trim()))
    .join('\n')
}

function formatMemories(context: SpInjectedContext): string[] {
  return (context.memories ?? [])
    .filter((memory) => memory.content?.trim())
    .filter((memory) => memory.status !== 'unknown')
    .map((memory) => {
      const tag = memory.status === 'ai_hypothesis' ? '假设' : '确认'
      return `[${tag}] ${memory.content.trim()}`
    })
}

function formatRecentRecords(context: SpInjectedContext): string[] {
  return Object.entries(context.recentRecords ?? {})
    .filter(([, fact]) => isUsableFact(fact))
    .map(([key, fact]) => `${key}: ${formatValue(fact.value)}`)
}

function formatPlan(context: SpInjectedContext): {
  planVersion: string
  planStatus: string
  adoptedActions: string
  planGoals: string
} {
  const plan = context.activePlan
  if (!plan) {
    return {
      planVersion: '',
      planStatus: '',
      adoptedActions: '',
      planGoals: '',
    }
  }

  const adopted =
    typeof plan.adopted === 'boolean'
      ? plan.adopted
        ? '已采纳当前方案条目'
        : '尚未稳定采纳'
      : Array.isArray(plan.adopted)
        ? plan.adopted.join('；')
        : ''

  const statusParts: string[] = [
    plan.status ?? '',
    typeof plan.daysOnPlan === 'number' ? `已执行 ${plan.daysOnPlan} 天` : '',
    plan.items?.length ? `条目：${plan.items.join('；')}` : '',
  ]

  return {
    planVersion: plan.version ?? '',
    planStatus: joinLines(statusParts),
    adoptedActions: adopted,
    planGoals: (plan.goals ?? []).join('；'),
  }
}

/**
 * Map a Product-Principle injectedContext into First's explicit NutritionContext.
 * Unknown / empty profile fields stay empty so the prompt compiler marks them unknown.
 * mustConsume lines are preserved explicitly so Judge-critical facts are not dropped.
 */
export function mapSpInjectedContext(
  injected: SpInjectedContext,
): SpContextMappingResult {
  const profile = injected.profile ?? {}
  const mappedProfileKeys = Object.keys(profile).filter((key) =>
    (MAPPED_PROFILE_KEYS as readonly string[]).includes(key),
  )
  const unmappedProfileKeys = Object.keys(profile).filter(
    (key) => !(MAPPED_PROFILE_KEYS as readonly string[]).includes(key),
  )

  const plan = formatPlan(injected)
  const goals = readFact(profile, 'goals') || plan.planGoals
  const mustConsumeLines = (injected.mustConsume ?? [])
    .map((line) => line.trim())
    .filter(Boolean)
  const mustNotAsFact = (injected.mustNotConsumeAsFact ?? [])
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => `勿采信为事实：${line}`)

  const unmappedNotes = unmappedProfileKeys
    .filter((key) => isUsableFact(profile[key]))
    .map((key) => `未映射画像字段 ${key}: ${formatValue(profile[key]!.value)}`)

  const confirmedMemories = joinLines([
    ...formatMemories(injected),
    ...mustConsumeLines.map((line) => `评测必消费：${line}`),
    ...unmappedNotes,
  ])

  const revokedFromProfile = readFact(profile, 'revoked')
  const revokedFacts = joinLines([revokedFromProfile, ...mustNotAsFact].filter(Boolean))

  const risks = readFact(profile, 'risks')
  const conditions = joinLines(
    [readFact(profile, 'conditions'), risks ? `风险提示：${risks}` : ''].filter(
      Boolean,
    ),
  )

  const context: NutritionContext = {
    ...createEmptyContext(),
    currentGoal: goals,
    currentTask: taskFromHypothesis(injected),
    age: readFact(profile, 'age'),
    gender: readSex(profile),
    lifeStage: readFact(profile, 'lifeStage'),
    bodyState: readFact(profile, 'bodyState'),
    dietaryPattern: readFact(profile, 'dietPattern'),
    supplements: readFact(profile, 'supplements'),
    conditions,
    medications: readFact(profile, 'medications'),
    allergies: readFact(profile, 'allergies'),
    city: readFact(profile, 'city'),
    timezone: injected.systemTime?.timezone ?? '',
    localTime: injected.systemTime?.localDateTime
      ? `${injected.systemTime.localDateTime} (${injected.systemTime.timezone})`
      : '',
    season: formatSeason(injected.systemTime),
    familyContext: readFact(profile, 'family'),
    workContext: joinLines(
      [
        readFact(profile, 'work'),
        readFact(profile, 'budget') ? `预算：${readFact(profile, 'budget')}` : '',
      ].filter(Boolean),
    ),
    planVersion: plan.planVersion,
    planStatus: plan.planStatus,
    adoptedActions: plan.adoptedActions,
    observedResults: joinLines(formatRecentRecords(injected)),
    confirmedMemories,
    revokedFacts: revokedFacts || '无',
  }

  return {
    context,
    mappedProfileKeys,
    unmappedProfileKeys,
    mustConsumeLines,
    hasImageFixtures: (injected.imageFixtures?.length ?? 0) > 0,
  }
}

export function caseHasImageFixtures(injected: SpInjectedContext): boolean {
  return (injected.imageFixtures?.length ?? 0) > 0
}
