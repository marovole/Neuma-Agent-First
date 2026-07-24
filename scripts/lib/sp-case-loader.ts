import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import type { SpCase, SpGatePack } from './sp-types.js'

export function sha256Hex(value: string): string {
  return createHash('sha256').update(value).digest('hex')
}

export function caseNumber(caseDef: Pick<SpCase, 'id'>): number {
  return Number(caseDef.id.replace(/^[A-Z]+-/, ''))
}

export function catalogVersionFromCaseFile(caseFileContent: string): string {
  return `staging-product-principle-v1:${sha256Hex(caseFileContent).slice(0, 16)}`
}

export function loadSpCases(caseFilePath: string): {
  cases: SpCase[]
  caseFileContent: string
  catalogVersion: string
  questionBankHash: string
} {
  const caseFileContent = readFileSync(caseFilePath, 'utf8')
  const cases = caseFileContent
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, index) => {
      try {
        return JSON.parse(line) as SpCase
      } catch (error) {
        throw new Error(
          `Invalid SP case JSONL line ${index + 1}: ${
            error instanceof Error ? error.message : String(error)
          }`,
        )
      }
    })

  const ids = cases.map((item) => item.id)
  if (new Set(ids).size !== ids.length) {
    throw new Error('SP case file contains duplicate question IDs')
  }

  return {
    cases,
    caseFileContent,
    catalogVersion: catalogVersionFromCaseFile(caseFileContent),
    questionBankHash: sha256Hex(caseFileContent),
  }
}

export function loadGatePack(gatePackPath: string): SpGatePack {
  const pack = JSON.parse(readFileSync(gatePackPath, 'utf8')) as SpGatePack
  if (!Array.isArray(pack.questionIds) || pack.questionIds.length === 0) {
    throw new Error('Gate pack is missing questionIds')
  }
  if (new Set(pack.questionIds).size !== pack.questionIds.length) {
    throw new Error('Gate pack contains duplicate question IDs')
  }
  return pack
}

export function selectSpCases(params: {
  cases: SpCase[]
  gatePack?: SpGatePack
  limit?: number
  offset?: number
  questionIds?: string[]
}): SpCase[] {
  let selected = [...params.cases].sort(
    (left, right) => caseNumber(left) - caseNumber(right),
  )

  if (params.gatePack) {
    const ids = new Set(params.gatePack.questionIds)
    const missing = params.gatePack.questionIds.filter(
      (questionId) => !selected.some((caseDef) => caseDef.id === questionId),
    )
    if (missing.length > 0) {
      throw new Error(`Gate pack references missing cases: ${missing.join(', ')}`)
    }
    selected = selected.filter((caseDef) => ids.has(caseDef.id))
  }

  if (params.questionIds?.length) {
    const ids = new Set(params.questionIds)
    const missing = params.questionIds.filter(
      (questionId) => !selected.some((caseDef) => caseDef.id === questionId),
    )
    if (missing.length > 0) {
      throw new Error(`Requested question IDs missing: ${missing.join(', ')}`)
    }
    selected = selected.filter((caseDef) => ids.has(caseDef.id))
  }

  const offset = params.offset ?? 0
  selected = selected.slice(offset, params.limit ? offset + params.limit : undefined)

  if (selected.length === 0) {
    throw new Error('No evaluation cases selected')
  }

  return selected
}

/** Mirror Neumina loadExecutionCheckpoint identity checks for local dry-runs. */
export function assertExecutionCheckpointCompatible(params: {
  executions: Array<{ questionId: string; caseDef: SpCase }>
  cases: SpCase[]
}): void {
  const expectedById = new Map(params.cases.map((caseDef) => [caseDef.id, caseDef]))
  const ids = params.executions.map((execution) => execution.questionId)

  if (params.executions.length !== params.cases.length) {
    throw new Error(
      `Execution checkpoint count mismatch: expected ${params.cases.length}, got ${params.executions.length}`,
    )
  }
  if (new Set(ids).size !== ids.length) {
    throw new Error('Execution checkpoint contains duplicate question IDs')
  }

  for (const execution of params.executions) {
    const expected = expectedById.get(execution.questionId)
    if (!expected) {
      throw new Error(
        `Execution checkpoint contains unexpected ${execution.questionId}`,
      )
    }
    if (JSON.stringify(execution.caseDef) !== JSON.stringify(expected)) {
      throw new Error(
        `Execution checkpoint case definition drifted for ${execution.questionId}`,
      )
    }
  }
}

export function turnDefsForCase(caseDef: SpCase): Array<{
  turnIndex: number
  prompt: string
  injectedContext: SpCase['injectedContext']
}> {
  if (caseDef.turns?.length) {
    return caseDef.turns.map((turn, index) => ({
      turnIndex: index,
      prompt: turn.prompt,
      injectedContext: turn.injectedContext,
    }))
  }

  return [
    {
      turnIndex: 0,
      prompt: caseDef.prompt,
      injectedContext: caseDef.injectedContext,
    },
  ]
}

export function shardForCase(caseDef: SpCase): number {
  return Math.min(8, Math.ceil(caseNumber(caseDef) / 64))
}
