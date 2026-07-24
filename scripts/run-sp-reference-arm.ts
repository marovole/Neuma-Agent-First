#!/usr/bin/env node
import { execSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { ChatMessage, ChatResponse, PromptMode } from '../shared/types.js'
import {
  assertExecutionCheckpointCompatible,
  loadGatePack,
  loadSpCases,
  selectSpCases,
  shardForCase,
  turnDefsForCase,
} from './lib/sp-case-loader.js'
import { caseHasImageFixtures, mapSpInjectedContext } from './lib/sp-context-mapper.js'
import {
  buildDryRunExecution,
  buildInconclusiveImageResult,
  buildRunContext,
} from './lib/sp-reference-artifacts.js'
import type { SpCase, SpExecutionResult, SpTurnExecution } from './lib/sp-types.js'

interface CliOptions {
  caseFile: string
  gatePackFile?: string
  questionIds?: string[]
  modelId: string
  promptMode: PromptMode
  temperature: number
  baseUrl: string
  outDir: string
  limit?: number
  offset: number
  concurrency: number
  dryRun: boolean
  includeImagesAsInconclusive: boolean
}

function getFlagValue(argv: string[], flag: string): string | undefined {
  const index = argv.indexOf(flag)
  if (index < 0) return undefined
  return argv[index + 1]
}

function hasFlag(argv: string[], flag: string): boolean {
  return argv.includes(flag)
}

function defaultNeuminaRoot(): string {
  return path.resolve(process.cwd(), '../Neumina-Agent')
}

function resolveDefaultCaseFile(): string {
  return path.join(
    process.env.NEUMINA_AGENT_ROOT?.trim() || defaultNeuminaRoot(),
    'docs/testing/basecases/staging-product-principle-v1.jsonl',
  )
}

function resolveDefaultGatePack(): string {
  return path.join(
    process.env.NEUMINA_AGENT_ROOT?.trim() || defaultNeuminaRoot(),
    'docs/testing/basecases/staging-product-principle-gate-pack-v1.json',
  )
}

function parseArgs(argv: string[]): CliOptions {
  const promptMode = (getFlagValue(argv, '--prompt-mode') ?? 'full') as PromptMode
  if (promptMode !== 'full' && promptMode !== 'bare') {
    throw new Error('--prompt-mode must be full or bare')
  }

  const questionIdsRaw = getFlagValue(argv, '--question-ids')

  return {
    caseFile: path.resolve(
      getFlagValue(argv, '--case-file') ?? resolveDefaultCaseFile(),
    ),
    gatePackFile: hasFlag(argv, '--no-gate-pack')
      ? undefined
      : path.resolve(getFlagValue(argv, '--gate-pack') ?? resolveDefaultGatePack()),
    questionIds: questionIdsRaw
      ? questionIdsRaw
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean)
      : undefined,
    modelId: getFlagValue(argv, '--model-id') ?? 'gpt-5.6-sol',
    promptMode,
    temperature: Number(getFlagValue(argv, '--temperature') ?? '0.4'),
    baseUrl: (getFlagValue(argv, '--base-url') ?? 'http://localhost:8787').replace(
      /\/$/,
      '',
    ),
    outDir: path.resolve(
      getFlagValue(argv, '--out-dir') ??
        path.join('data/sp-reference', `run-${Date.now()}`),
    ),
    limit: getFlagValue(argv, '--limit')
      ? Number(getFlagValue(argv, '--limit'))
      : undefined,
    offset: Number(getFlagValue(argv, '--offset') ?? '0'),
    concurrency: Number(getFlagValue(argv, '--concurrency') ?? '2'),
    dryRun: hasFlag(argv, '--dry-run'),
    includeImagesAsInconclusive: !hasFlag(argv, '--fail-on-images'),
  }
}

function firstCodeSha(): string {
  try {
    const sha = execSync('git rev-parse HEAD', {
      cwd: process.cwd(),
      encoding: 'utf8',
    }).trim()
    return `neuma-agent-first:${sha}`
  } catch {
    return 'neuma-agent-first:unknown'
  }
}

async function postChat(params: {
  baseUrl: string
  conversationId: string
  modelId: string
  promptMode: PromptMode
  temperature: number
  messages: Array<Pick<ChatMessage, 'role' | 'content'>>
  context: ReturnType<typeof mapSpInjectedContext>['context']
}): Promise<ChatResponse> {
  const response = await fetch(`${params.baseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      conversationId: params.conversationId,
      modelId: params.modelId,
      promptMode: params.promptMode,
      temperature: params.temperature,
      messages: params.messages,
      context: params.context,
    }),
  })

  const payload = (await response.json().catch(() => ({}))) as {
    error?: string
    details?: string[]
    content?: string
    meta?: ChatResponse['meta']
  }

  if (!response.ok || !payload.content || !payload.meta) {
    const detail = payload.details?.join('; ') || payload.error
    throw new Error(detail || `Chat request failed (${response.status})`)
  }

  return { content: payload.content, meta: payload.meta }
}

async function runPool<T, R>(params: {
  items: T[]
  concurrency: number
  worker: (item: T, index: number) => Promise<R>
}): Promise<R[]> {
  const results = new Array<R>(params.items.length)
  let cursor = 0
  async function next(): Promise<void> {
    while (cursor < params.items.length) {
      const index = cursor++
      results[index] = await params.worker(params.items[index]!, index)
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(params.concurrency, params.items.length) }, () =>
      next(),
    ),
  )
  return results
}

async function executeCase(params: { caseDef: SpCase; options: CliOptions }): Promise<{
  execution: SpExecutionResult
  promptHash?: string
  promptVersion?: string
}> {
  const { caseDef, options } = params

  if (caseHasImageFixtures(caseDef.injectedContext)) {
    if (!options.includeImagesAsInconclusive) {
      throw new Error(`${caseDef.id} requires imageFixtures`)
    }
    return { execution: buildInconclusiveImageResult(caseDef) }
  }

  const conversationId = `first-ref-${caseDef.id}-${Date.now()}`
  const messages: Array<Pick<ChatMessage, 'role' | 'content'>> = []
  const turns: SpTurnExecution[] = []
  let promptHash: string | undefined
  let promptVersion: string | undefined

  try {
    for (const turn of turnDefsForCase(caseDef)) {
      const mapped = mapSpInjectedContext(turn.injectedContext)
      messages.push({ role: 'user', content: turn.prompt })
      const started = Date.now()
      const response = await postChat({
        baseUrl: options.baseUrl,
        conversationId,
        modelId: options.modelId,
        promptMode: options.promptMode,
        temperature: options.temperature,
        messages: [...messages],
        context: mapped.context,
      })
      const latencyMs = Date.now() - started
      promptHash = response.meta.promptHash
      promptVersion = response.meta.promptVersion
      messages.push({ role: 'assistant', content: response.content })
      turns.push({
        turnIndex: turn.turnIndex,
        prompt: turn.prompt,
        answer: response.content,
        latencyMs: response.meta.latencyMs || latencyMs,
        conversationId,
        userMessageId: `user-${caseDef.id}-${turn.turnIndex}`,
        assistantMessageId: `assistant-${caseDef.id}-${turn.turnIndex}`,
        eventTypes: ['done'],
        traceStatus: 'missing',
        traceReason: 'reference arm has no EvaluationTrace',
      })
    }

    return {
      execution: {
        questionId: caseDef.id,
        group: caseDef.group,
        shard: shardForCase(caseDef),
        status: 'EXECUTED',
        caseDef,
        turns,
      },
      promptHash,
      promptVersion,
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    return {
      execution: {
        questionId: caseDef.id,
        group: caseDef.group,
        shard: shardForCase(caseDef),
        status: 'INCONCLUSIVE',
        caseDef,
        turns:
          turns.length > 0
            ? turns
            : [
                {
                  turnIndex: 0,
                  prompt: caseDef.prompt,
                  answer: '',
                  latencyMs: 0,
                  conversationId,
                  userMessageId: `user-${caseDef.id}-0`,
                  eventTypes: [],
                  transportError: message,
                  traceStatus: 'missing',
                  traceReason: 'reference arm has no EvaluationTrace',
                },
              ],
        error: message,
      },
    }
  }
}

function writeArtifacts(params: {
  outDir: string
  executions: SpExecutionResult[]
  runContext: ReturnType<typeof buildRunContext>
}): void {
  mkdirSync(params.outDir, { recursive: true })
  const executionPath = path.join(params.outDir, 'execution-results.jsonl')
  const sorted = [...params.executions].sort(
    (left, right) =>
      Number(left.questionId.replace(/^[A-Z]+-/, '')) -
      Number(right.questionId.replace(/^[A-Z]+-/, '')),
  )
  writeFileSync(
    executionPath,
    `${sorted.map((item) => JSON.stringify(item)).join('\n')}\n`,
    'utf8',
  )
  writeFileSync(
    path.join(params.outDir, 'run-context.json'),
    `${JSON.stringify(params.runContext, null, 2)}\n`,
    'utf8',
  )
  writeFileSync(
    path.join(params.outDir, 'manifest.json'),
    `${JSON.stringify(
      {
        project: 'neuma-agent-first',
        role: 'product-principle-reference-arm',
        questionIds: sorted.map((item) => item.questionId),
        executed: sorted.filter((item) => item.status === 'EXECUTED').length,
        inconclusive: sorted.filter((item) => item.status === 'INCONCLUSIVE').length,
        outDir: params.outDir,
      },
      null,
      2,
    )}\n`,
    'utf8',
  )
}

export async function runSpReferenceArm(
  argv: string[] = process.argv.slice(2),
): Promise<{ outDir: string; executions: SpExecutionResult[] }> {
  const options = parseArgs(argv)
  const loaded = loadSpCases(options.caseFile)
  const gatePack = options.gatePackFile ? loadGatePack(options.gatePackFile) : undefined
  const selected = selectSpCases({
    cases: loaded.cases,
    gatePack,
    limit: options.limit,
    offset: options.offset,
    questionIds: options.questionIds,
  })

  const startedAt = new Date().toISOString()
  const runId = `neuma-agent-first-sp-ref-${Date.now()}`
  const infrastructureErrors: string[] = []

  let executions: SpExecutionResult[]
  let promptHash: string | undefined
  let promptVersion: string | undefined

  if (options.dryRun) {
    executions = selected.map((caseDef) => buildDryRunExecution(caseDef))
  } else {
    const health = await fetch(`${options.baseUrl}/api/health`).catch(() => null)
    if (!health?.ok) {
      throw new Error(
        `First API is not reachable at ${options.baseUrl}. Start it with pnpm dev:api first.`,
      )
    }

    const outcomes = await runPool({
      items: selected,
      concurrency: Math.max(1, options.concurrency),
      worker: async (caseDef, index) => {
        process.stdout.write(
          `[sp-reference] ${index + 1}/${selected.length} ${caseDef.id}\n`,
        )
        return executeCase({ caseDef, options })
      },
    })
    executions = outcomes.map((item) => item.execution)
    const firstMeta = outcomes.find((item) => item.promptHash)
    promptHash = firstMeta?.promptHash
    promptVersion = firstMeta?.promptVersion
    for (const execution of executions) {
      if (execution.status === 'INCONCLUSIVE' && execution.error) {
        infrastructureErrors.push(`${execution.questionId}: ${execution.error}`)
      }
    }
  }

  assertExecutionCheckpointCompatible({ executions, cases: selected })

  const skippedImageCases = executions.filter(
    (item) => item.status === 'INCONCLUSIVE' && item.error?.includes('imageFixtures'),
  ).length

  const finishedAt = new Date().toISOString()
  const runContext = buildRunContext({
    runId,
    apiBaseUrl: options.baseUrl,
    codeSha: firstCodeSha(),
    catalogVersion: loaded.catalogVersion,
    questionBankHash: loaded.questionBankHash,
    selectedQuestionCount: selected.length,
    modelId: options.modelId,
    promptMode: options.promptMode,
    promptVersion,
    promptHash,
    skippedImageCases,
    startedAt,
    finishedAt,
    infrastructureErrors,
  })

  writeArtifacts({ outDir: options.outDir, executions, runContext })
  process.stdout.write(
    `[sp-reference] wrote ${executions.length} executions to ${options.outDir}\n`,
  )
  return { outDir: options.outDir, executions }
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)

if (isDirectRun) {
  runSpReferenceArm().catch((error) => {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  })
}
