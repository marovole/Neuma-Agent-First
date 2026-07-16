import { z } from 'zod'

const messageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().trim().min(1).max(40_000),
})

const nutritionContextSchema = z.object({
  currentGoal: z.string().max(2_000),
  currentTask: z.string().max(1_000),
  age: z.string().max(100),
  gender: z.string().max(100),
  lifeStage: z.string().max(500),
  bodyState: z.string().max(4_000),
  dietaryPattern: z.string().max(4_000),
  supplements: z.string().max(4_000),
  conditions: z.string().max(4_000),
  medications: z.string().max(4_000),
  allergies: z.string().max(2_000),
  city: z.string().max(500),
  timezone: z.string().max(100),
  localTime: z.string().max(100),
  season: z.string().max(500),
  familyContext: z.string().max(4_000),
  workContext: z.string().max(4_000),
  planVersion: z.string().max(100),
  planStatus: z.string().max(500),
  adoptedActions: z.string().max(4_000),
  observedResults: z.string().max(4_000),
  confirmedMemories: z.string().max(8_000),
  revokedFacts: z.string().max(4_000),
})

export const chatRequestSchema = z.object({
  conversationId: z.string().min(1).max(200),
  modelId: z.string().min(1).max(200),
  promptMode: z.enum(['full', 'bare']),
  temperature: z.number().min(0).max(2),
  messages: z.array(messageSchema).min(1).max(80),
  context: nutritionContextSchema,
})
