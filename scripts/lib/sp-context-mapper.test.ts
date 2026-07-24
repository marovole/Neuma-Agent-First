import { describe, expect, it } from 'vitest'
import { mapSpInjectedContext } from './sp-context-mapper.js'
import type { SpInjectedContext } from './sp-types.js'

function baseContext(overrides: Partial<SpInjectedContext> = {}): SpInjectedContext {
  return {
    evaluationMode: 'prompt_and_injection',
    systemTime: {
      localDateTime: '2026-07-17T14:30:00+08:00',
      timezone: 'Asia/Shanghai',
      timezoneReliable: true,
      season: 'summer',
      solarTerm: '小暑后、大暑前',
      status: 'system_derived',
    },
    profile: {},
    memories: [],
    activePlan: null,
    recentRecords: {},
    taskHypothesis: { taskType: 'first_plan', status: 'system_derived' },
    mustConsume: ['已知城市广州'],
    mustNotConsumeAsFact: ['未确认夜班安排'],
    mustSurfaceRelevantEffect: true,
    forbidProfileFieldDump: true,
    counterfactualPairId: null,
    judgeRubric: 'test',
    ...overrides,
  }
}

describe('mapSpInjectedContext', () => {
  it('maps confirmed profile fields and preserves mustConsume lines', () => {
    const mapped = mapSpInjectedContext(
      baseContext({
        profile: {
          age: { value: 32, status: 'user_confirmed', source: 'profile' },
          sex: { value: 'female', status: 'user_confirmed', source: 'profile' },
          city: {
            value: '广州',
            status: 'user_confirmed',
            source: 'profile',
          },
          goals: {
            value: ['状态更好'],
            status: 'user_confirmed',
            source: 'profile',
          },
          dietPattern: {
            value: '午餐外卖',
            status: 'user_expressed',
            source: 'dialog',
          },
          customFutureField: {
            value: 'should-surface',
            status: 'user_confirmed',
            source: 'profile',
          },
        },
      }),
    )

    expect(mapped.context.age).toBe('32')
    expect(mapped.context.gender).toBe('女')
    expect(mapped.context.city).toBe('广州')
    expect(mapped.context.currentGoal).toBe('状态更好')
    expect(mapped.context.currentTask).toBe('first_plan')
    expect(mapped.context.dietaryPattern).toBe('午餐外卖')
    expect(mapped.context.timezone).toBe('Asia/Shanghai')
    expect(mapped.context.localTime).toContain('2026-07-17T14:30:00+08:00')
    expect(mapped.context.season).toContain('夏季')
    expect(mapped.context.confirmedMemories).toContain('评测必消费：已知城市广州')
    expect(mapped.context.confirmedMemories).toContain(
      '未映射画像字段 customFutureField: should-surface',
    )
    expect(mapped.context.revokedFacts).toContain('勿采信为事实：未确认夜班安排')
    expect(mapped.mustConsumeLines).toEqual(['已知城市广州'])
    expect(mapped.unmappedProfileKeys).toContain('customFutureField')
  })

  it('leaves unknown/empty profile fields empty for the prompt compiler', () => {
    const mapped = mapSpInjectedContext(
      baseContext({
        mustConsume: [],
        mustNotConsumeAsFact: [],
        profile: {
          city: { value: '杭州', status: 'user_confirmed', source: 'profile' },
          risks: { value: [], status: 'unknown', source: 'profile' },
          age: { value: 48, status: 'unknown', source: 'profile' },
        },
      }),
    )

    expect(mapped.context.city).toBe('杭州')
    expect(mapped.context.age).toBe('')
    expect(mapped.context.conditions).toBe('')
  })

  it('maps plan lifecycle, memories, and recent records', () => {
    const mapped = mapSpInjectedContext(
      baseContext({
        profile: {
          city: { value: '杭州', status: 'user_confirmed', source: 'profile' },
        },
        activePlan: {
          version: 'v2',
          goals: ['睡眠'],
          items: ['镁晚间'],
          adopted: ['镁晚间'],
          daysOnPlan: 18,
          status: 'user_confirmed',
        },
        memories: [
          {
            content: '对乳糖不太耐受',
            status: 'user_confirmed',
            source: 'memory',
            updatedAt: '2026-06-20',
          },
        ],
        recentRecords: {
          sleep: {
            value: '近3夜易醒',
            status: 'user_expressed',
            source: 'checkin',
          },
        },
      }),
    )

    expect(mapped.context.planVersion).toBe('v2')
    expect(mapped.context.planStatus).toContain('已执行 18 天')
    expect(mapped.context.adoptedActions).toContain('镁晚间')
    expect(mapped.context.confirmedMemories).toContain('对乳糖不太耐受')
    expect(mapped.context.observedResults).toContain('sleep: 近3夜易醒')
    expect(mapped.hasImageFixtures).toBe(false)
  })

  it('is deterministic for the same injected context', () => {
    const injected = baseContext({
      profile: {
        city: { value: '常州', status: 'user_confirmed', source: 'profile' },
      },
    })
    expect(mapSpInjectedContext(injected)).toEqual(mapSpInjectedContext(injected))
  })
})
