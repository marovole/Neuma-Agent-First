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
      `模型 ${target.label} 缺少环境变量 ${target.apiKeyEnv}。请在 .env 中配置后重启服务。`,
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
    max_tokens: target.maxTokens,
  }

  if (target.supportsTemperature !== false) {
    body.temperature = request.temperature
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

  const endpoint = `${target.baseUrl.replace(/\/$/, '')}/chat/completions`
  const started = performance.now()
  let response: Response
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(180_000),
    })
  } catch (error) {
    if (error instanceof Error && ['AbortError', 'TimeoutError'].includes(error.name)) {
      throw new Error(`模型 ${target.label} 在 180 秒内没有返回，请稍后重试。`)
    }
    throw new Error(
      `无法连接模型 ${target.label}（${target.baseUrl}）。请确认目标服务已启动且地址可访问。`,
    )
  }
  const latencyMs = Math.round(performance.now() - started)
  const responseText = await response.text()

  if (!response.ok) {
    throw new Error(
      `${target.provider} 返回 ${response.status}：${responseText.slice(0, 500)}`,
    )
  }

  const payload = JSON.parse(responseText) as {
    model?: string
    id?: string
  }
  const content = extractContent(payload)
  if (!content) throw new Error(`模型 ${target.label} 返回了空回答。`)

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
    temperature: target.supportsTemperature !== false ? request.temperature : undefined,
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
