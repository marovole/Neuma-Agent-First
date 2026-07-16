export type PromptMode = 'full' | 'bare'
export type MessageRole = 'user' | 'assistant'

export interface ChatMessage {
  id: string
  role: MessageRole
  content: string
  createdAt: string
  meta?: RunMeta
}

export interface NutritionContext {
  currentGoal: string
  currentTask: string
  age: string
  gender: string
  lifeStage: string
  bodyState: string
  dietaryPattern: string
  supplements: string
  conditions: string
  medications: string
  allergies: string
  city: string
  timezone: string
  localTime: string
  season: string
  familyContext: string
  workContext: string
  planVersion: string
  planStatus: string
  adoptedActions: string
  observedResults: string
  confirmedMemories: string
  revokedFacts: string
}

export interface ModelSummary {
  id: string
  label: string
  provider: string
  model: string
  configured: boolean
  credentialMode: 'api-key' | 'none'
  supportsTemperature: boolean
}

export interface UsageSummary {
  promptTokens?: number
  completionTokens?: number
  reasoningTokens?: number
  totalTokens?: number
}

export interface RunMeta {
  runId: string
  requestedModel: string
  responseModel: string
  provider: string
  promptMode: PromptMode
  promptVersion: string
  promptHash: string
  templateHash: string
  temperature?: number
  latencyMs: number
  usage: UsageSummary
  createdAt: string
}

export interface ChatRequest {
  conversationId: string
  modelId: string
  promptMode: PromptMode
  temperature: number
  messages: Array<Pick<ChatMessage, 'role' | 'content'>>
  context: NutritionContext
}

export interface ChatResponse {
  content: string
  meta: RunMeta
}

export interface CompareResult {
  id: string
  label: 'A' | 'B'
  modelId: string
  promptMode: PromptMode
  status: 'idle' | 'loading' | 'completed' | 'failed'
  content: string
  error: string
  meta?: RunMeta
  rating?: number
}

export interface SavedSession {
  id: string
  title: string
  modelId: string
  messages: ChatMessage[]
  context: NutritionContext
  createdAt: string
  updatedAt: string
}
