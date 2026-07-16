import type {
  ChatRequest,
  ChatResponse,
  ModelSummary,
} from '../../shared/types'

interface ApiErrorPayload {
  error?: string
  details?: string[]
}

async function readJson<T>(response: Response): Promise<T> {
  const payload = (await response.json().catch(() => ({}))) as ApiErrorPayload
  if (!response.ok) {
    const detail = payload.details?.join('；')
    throw new Error(detail || payload.error || `请求失败（${response.status}）`)
  }
  return payload as T
}

export async function fetchModels(): Promise<ModelSummary[]> {
  const response = await fetch('/api/models')
  const payload = await readJson<{ models: ModelSummary[] }>(response)
  return payload.models
}

export async function postChat(request: ChatRequest): Promise<ChatResponse> {
  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
  })
  return readJson<ChatResponse>(response)
}
