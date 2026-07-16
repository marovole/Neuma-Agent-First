import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import type { NutritionContext, PromptMode } from '../shared/types.js'

export const PROMPT_VERSION = 'single-nutritionist-v1.0'

interface CompiledPrompt {
  content: string
  promptHash: string
  templateHash: string
}

let templateCache: string | undefined

function digest(content: string): string {
  return createHash('sha256').update(content).digest('hex')
}

async function loadTemplate(): Promise<string> {
  if (templateCache) return templateCache
  const promptPath = path.join(process.cwd(), 'prompts/single-nutritionist-v1.txt')
  templateCache = (await readFile(promptPath, 'utf8')).trim()
  return templateCache
}

function fact(value: string, state: 'known' | 'derived' = 'known') {
  return value.trim() ? { state, value: value.trim() } : { state: 'unknown' }
}

function buildContextEnvelope(context: NutritionContext): string {
  const envelope = {
    contractVersion: 1,
    instruction:
      'Use only facts present here or in the conversation. Unknown fields stay unknown. Revoked facts must never be reused.',
    currentGoalAndTask: {
      goal: fact(context.currentGoal),
      task: fact(context.currentTask),
    },
    personAndBody: {
      age: fact(context.age),
      gender: fact(context.gender),
      lifeStage: fact(context.lifeStage),
      bodyState: fact(context.bodyState),
      dietaryPattern: fact(context.dietaryPattern),
      supplements: fact(context.supplements),
      conditions: fact(context.conditions),
      medications: fact(context.medications),
      allergies: fact(context.allergies),
    },
    timeAndPlace: {
      city: fact(context.city),
      timezone: fact(context.timezone),
      localTime: fact(context.localTime, 'derived'),
      season: fact(context.season, 'derived'),
    },
    familyContext: fact(context.familyContext),
    workContext: fact(context.workContext),
    planLifecycle: {
      version: fact(context.planVersion),
      status: fact(context.planStatus),
      adoptedActions: fact(context.adoptedActions),
      observedResults: fact(context.observedResults),
    },
    factReliability: {
      confirmedMemories: fact(context.confirmedMemories),
      revokedFacts: fact(context.revokedFacts),
    },
  }

  return [
    '<runtime_context>',
    JSON.stringify(envelope, null, 2),
    '</runtime_context>',
  ].join('\n')
}

export async function compilePrompt(
  mode: PromptMode,
  context: NutritionContext,
): Promise<CompiledPrompt> {
  const template = await loadTemplate()
  const templateHash = digest(template)
  if (mode === 'bare') {
    return { content: '', promptHash: '', templateHash }
  }

  const content = `${template}\n\n${buildContextEnvelope(context)}`
  return { content, promptHash: digest(content), templateHash }
}
