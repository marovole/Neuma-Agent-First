import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { z } from 'zod'
import type { ModelSummary } from '../shared/types.js'

const modelConfigSchema = z.object({
  models: z.array(
    z.object({
      id: z.string().min(1),
      label: z.string().min(1),
      provider: z.string().min(1),
      baseUrl: z.string().url(),
      model: z.string().min(1),
      apiKeyEnv: z.string().min(1),
      reasoningStyle: z.enum(['openrouter', 'openai', 'none']),
      reasoningEffort: z.enum(['none', 'low', 'medium', 'high']),
      supportsTemperature: z.boolean().optional(),
      maxTokens: z.number().int().positive().max(20_000),
    }),
  ),
})

export type ModelTarget = z.infer<typeof modelConfigSchema>['models'][number]

let cachedTargets: ModelTarget[] | undefined

function isLocalTarget(target: ModelTarget): boolean {
  const url = new URL(target.baseUrl)
  return ['localhost', '127.0.0.1'].includes(url.hostname)
}

export function hasCredential(target: ModelTarget): boolean {
  return Boolean(process.env[target.apiKeyEnv]) || isLocalTarget(target)
}

export async function loadModelTargets(): Promise<ModelTarget[]> {
  if (cachedTargets) return cachedTargets

  const root = process.cwd()
  const localPath = path.join(root, 'config/models.local.json')
  const defaultPath = path.join(root, 'config/models.json')
  let raw: string

  try {
    raw = await readFile(localPath, 'utf8')
  } catch {
    raw = await readFile(defaultPath, 'utf8')
  }

  cachedTargets = modelConfigSchema.parse(JSON.parse(raw)).models
  return cachedTargets
}

export async function getModelTarget(modelId: string): Promise<ModelTarget> {
  const target = (await loadModelTargets()).find((item) => item.id === modelId)
  if (!target) throw new Error(`未知模型目标：${modelId}`)
  return target
}

export async function listModelSummaries(): Promise<ModelSummary[]> {
  return (await loadModelTargets()).map((target) => ({
    id: target.id,
    label: target.label,
    provider: target.provider,
    model: target.model,
    configured: hasCredential(target),
    credentialMode: isLocalTarget(target) ? 'none' : 'api-key',
    supportsTemperature: target.supportsTemperature !== false,
  }))
}
