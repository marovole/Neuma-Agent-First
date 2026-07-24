import type { PromptMode } from '../../shared/types.js'
import { caseHasImageFixtures, mapSpInjectedContext } from './sp-context-mapper.js'
import { shardForCase, turnDefsForCase } from './sp-case-loader.js'
import type {
  SpCase,
  SpExecutionResult,
  SpRunContext,
  SpTurnExecution,
} from './sp-types.js'

export function buildInconclusiveImageResult(caseDef: SpCase): SpExecutionResult {
  const turns = turnDefsForCase(caseDef).map((turn) => ({
    turnIndex: turn.turnIndex,
    prompt: turn.prompt,
    answer: '',
    latencyMs: 0,
    conversationId: `first-ref-${caseDef.id}`,
    userMessageId: `user-${caseDef.id}-${turn.turnIndex}`,
    eventTypes: [],
    traceStatus: 'missing' as const,
    traceReason: 'neuma-agent-first has no image fixture upload path',
    transportError: 'IMAGE_FIXTURE_UNSUPPORTED',
  }))

  return {
    questionId: caseDef.id,
    group: caseDef.group,
    shard: shardForCase(caseDef),
    status: 'INCONCLUSIVE',
    caseDef,
    turns,
    error:
      'Neuma-Agent-first reference arm does not support imageFixtures; skipped for MVP.',
  }
}

export function buildDryRunExecution(caseDef: SpCase): SpExecutionResult {
  if (caseHasImageFixtures(caseDef.injectedContext)) {
    return buildInconclusiveImageResult(caseDef)
  }

  const conversationId = `first-ref-dry-${caseDef.id}`
  const turns: SpTurnExecution[] = turnDefsForCase(caseDef).map((turn) => {
    // Ensure mapping stays deterministic even in dry-run.
    mapSpInjectedContext(turn.injectedContext)
    return {
      turnIndex: turn.turnIndex,
      prompt: turn.prompt,
      answer: '[dry-run] neuma-agent-first reference arm placeholder',
      latencyMs: 0,
      conversationId,
      userMessageId: `user-${caseDef.id}-${turn.turnIndex}`,
      assistantMessageId: `assistant-${caseDef.id}-${turn.turnIndex}`,
      eventTypes: ['dry-run'],
      traceStatus: 'missing',
      traceReason: 'reference arm has no EvaluationTrace',
    }
  })

  return {
    questionId: caseDef.id,
    group: caseDef.group,
    shard: shardForCase(caseDef),
    status: 'EXECUTED',
    caseDef,
    turns,
  }
}

export function buildRunContext(params: {
  runId: string
  apiBaseUrl: string
  codeSha: string
  catalogVersion: string
  questionBankHash: string
  selectedQuestionCount: number
  modelId: string
  promptMode: PromptMode
  promptVersion?: string
  promptHash?: string
  skippedImageCases: number
  startedAt: string
  finishedAt?: string
  infrastructureErrors?: string[]
}): SpRunContext {
  const digestParts = [
    'neuma-agent-first',
    params.promptMode,
    params.modelId,
    params.promptVersion ?? 'unknown-prompt',
    params.promptHash?.slice(0, 16) ?? 'no-hash',
  ]

  return {
    schemaVersion: 1,
    runId: params.runId,
    evidenceRole: 'baseline',
    codeSha: params.codeSha,
    apiBaseUrl: params.apiBaseUrl,
    runtimeConfigDigest: digestParts.join(':'),
    kbVersion: 'none',
    judgeModel: 'deferred-to-neumina-judge-resume',
    judgeBaseUrl: 'deferred-to-neumina-judge-resume',
    judgeReasoningEffort: 'deferred',
    catalogVersion: params.catalogVersion,
    selectedQuestionCount: params.selectedQuestionCount,
    infrastructureErrors: params.infrastructureErrors ?? [],
    startedAt: params.startedAt,
    finishedAt: params.finishedAt,
    questionBankHash: params.questionBankHash,
    referenceArm: {
      project: 'neuma-agent-first',
      promptMode: params.promptMode,
      modelId: params.modelId,
      promptVersion: params.promptVersion,
      promptHash: params.promptHash,
      skippedImageCases: params.skippedImageCases,
    },
  }
}
