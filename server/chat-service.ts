import { randomUUID } from 'node:crypto'
import type { ChatRequest, ChatResponse, UsageSummary } from '../shared/types.js'
import { getModelTarget, hasCredential } from './model-registry.js'
import { compilePrompt, PROMPT_VERSION } from './prompt-compiler.js'
import { appendRunLog } from './run-log.js'

function extractContent(payload: unknown): string {
  const data = payload as {
    choices?: Array<{
      message?: { content?: string | Array<{ text?: string }> }
    }>
  }
  const content = data.choices?.[0]?.message?.content
  if (typeof content === 'string') return content.trim()
  if (Array.isArray(content)) {
    return content
      .map((item) => item.text ?? '')
      .filter(Boolean)
      .join('\n')
      .trim()
  }
  return ''
}

function extractUsage(payload: unknown): UsageSummary {
  const data = payload as {
    usage?: {
      prompt_tokens?: number
      completion_tokens?: number
      total_tokens?: number
      completion_tokens_details?: { reasoning_tokens?: number }
    }
  }
  const usage = data.usage
  return {
    promptTokens: usage?.prompt_tokens,
    completionTokens: usage?.completion_tokens,
    reasoningTokens: usage?.completion_tokens_details?.reasoning_tokens,
    totalTokens: usage?.total_tokens,
  }
}

export async function runChat(request: ChatRequest): Promise<ChatResponse> {
  const target = await getModelTarget(request.modelId)
  if (!hasCredential(target)) {
    throw new Error(
      `Missing ${target.apiKeyEnv}. Add it to .env before using ${target.label}.`,
    )
  }

  const compiled = await compilePrompt(request.promptMode, request.context)
  const messages: Array<{ role: string; content: string }> = []
  if (compiled.content) {
    messages.push({ role: 'system', content: compiled.content })
  }
  messages.push(...request.messages)

  const body: Record<string, unknown> = {
    model: target.model,
    messages,
    temperature: request.temperature,
    max_tokens: target.maxTokens,
  }

  if (target.reasoningStyle === 'openrouter') {
    body.reasoning = {
      effort: target.reasoningEffort,
      exclude: true,
    }
  } else if (target.reasoningStyle === 'openai') {
    body.reasoning_effort = target.reasoningEffort
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  }
  const apiKey = process.env[target.apiKeyEnv]
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`
  if (target.provider === 'OpenRouter') {
    headers['HTTP-Referer'] = 'http://localhost:5173'
    headers['X-Title'] = 'Neuma Agent First'
  }

  const started = performance.now()
  const response = await fetch(
    `${target.baseUrl.replace(/\/$/, '')}/chat/completions`,
    {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(180_000),
    },
  )
  const latencyMs = Math.round(performance.now() - started)
  const responseText = await response.text()

  if (!response.ok) {
    throw new Error(
      `${target.provider} returned ${response.status}: ${responseText.slice(0, 500)}`,
    )
  }

  const payload = JSON.parse(responseText) as {
    model?: string
    id?: string
  }
  const content = extractContent(payload)
  if (!content) throw new Error('The model returned an empty response.')

  const createdAt = new Date().toISOString()
  const meta = {
    runId: randomUUID(),
    requestedModel: target.model,
    responseModel: payload.model ?? target.model,
    provider: target.provider,
    promptMode: request.promptMode,
    promptVersion: PROMPT_VERSION,
    promptHash: compiled.promptHash,
    templateHash: compiled.templateHash,
    latencyMs,
    usage: extractUsage(payload),
    createdAt,
  } satisfies ChatResponse['meta']

  await appendRunLog({
    ...meta,
    providerRequestId: payload.id,
    conversationId: request.conversationId,
    modelTargetId: target.id,
    context: request.context,
    messages: request.messages,
    answer: content,
  })

  return { content, meta }
}
