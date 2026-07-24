/**
 * Slim Product-Principle case contracts for the First reference arm.
 * Kept local so this repo never imports Neumina packages.
 */

export interface SpInjectedFact<T = unknown> {
  value: T
  status: string
  source: string
  updatedAt?: string
}

export interface SpImageFixture {
  assetId: string
  path: string
  role: string
  mimeType: string
  uploadAs: string
  caption: string | null
  expectedObservations: string[]
  title?: string
}

export interface SpInjectedContext {
  evaluationMode: string
  systemTime: {
    localDateTime: string
    timezone: string
    timezoneReliable: boolean
    season: string
    solarTerm: string
    status: string
  }
  profile: Record<string, SpInjectedFact>
  memories: Array<{
    content: string
    status: string
    source: string
    updatedAt: string
  }>
  activePlan: {
    version: string
    goals?: string[]
    items: string[]
    adopted?: boolean | string[]
    daysOnPlan?: number
    status?: string
    seasonAssumed?: string
  } | null
  recentRecords: Record<string, SpInjectedFact>
  taskHypothesis:
    SpInjectedFact<{ taskType?: string }> | { taskType: string; status: string }
  mustConsume: string[]
  mustNotConsumeAsFact: string[]
  mustSurfaceRelevantEffect: boolean
  forbidProfileFieldDump: boolean
  counterfactualPairId: string | null
  judgeRubric: string
  retrievalStatus?: 'empty' | 'irrelevant' | null
  imageFixtures?: SpImageFixture[]
}

export interface SpTurn {
  turn: number
  prompt: string
  must: string[]
  mustNot: string[]
  injectedContext: SpInjectedContext
}

export interface SpCase {
  id: string
  group: string
  contracts: string[]
  prdScenarios: string[]
  prompt: string
  turns?: SpTurn[]
  injectedContext: SpInjectedContext
  nutritionPlanExpected: boolean
  must: string[]
  mustNot: string[]
  judgeFocus: string
  claimIds: string[]
  scoringAnchors: {
    passSignals: string[]
    failSignals: string[]
    vetoSignals: string[]
  }
  optimizationLoop: Record<string, unknown>
  scenarioTags?: Record<string, unknown>
}

export interface SpTurnExecution {
  turnIndex: number
  prompt: string
  answer: string
  latencyMs: number
  conversationId: string
  userMessageId: string
  assistantMessageId?: string
  eventTypes: string[]
  transportError?: string
  traceStatus: 'ok' | 'missing' | 'incomplete' | 'invalid'
  traceReason?: string
}

export interface SpExecutionResult {
  questionId: string
  group: string
  shard: number
  status: 'EXECUTED' | 'INCONCLUSIVE' | 'INVALID_SCENARIO'
  caseDef: SpCase
  turns: SpTurnExecution[]
  error?: string
}

export interface SpRunContext {
  schemaVersion: 1
  runId: string
  evidenceRole: 'baseline' | 'candidate' | 'repeat'
  codeSha: string
  apiBaseUrl: string
  runtimeConfigDigest: string
  kbVersion: string
  judgeModel: string
  judgeBaseUrl: string
  judgeReasoningEffort: string
  catalogVersion: string
  selectedQuestionCount: number
  infrastructureErrors: string[]
  startedAt: string
  finishedAt?: string
  questionBankHash?: string
  /** First-specific metadata; ignored by Neumina promotion gates. */
  referenceArm?: {
    project: 'neuma-agent-first'
    promptMode: 'full' | 'bare'
    modelId: string
    promptVersion?: string
    promptHash?: string
    skippedImageCases: number
  }
}

export interface SpGatePack {
  version: string
  title?: string
  questionCount: number
  questionIds: string[]
}
