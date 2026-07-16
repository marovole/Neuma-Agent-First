import { describe, expect, it } from 'vitest'
import { chatRequestSchema } from '../contracts.js'

const context = {
  currentGoal: '',
  currentTask: '',
  age: '',
  gender: '',
  lifeStage: '',
  bodyState: '',
  dietaryPattern: '',
  supplements: '',
  conditions: '',
  medications: '',
  allergies: '',
  city: '',
  timezone: '',
  localTime: '',
  season: '',
  familyContext: '',
  workContext: '',
  planVersion: '',
  planStatus: '',
  adoptedActions: '',
  observedResults: '',
  confirmedMemories: '',
  revokedFacts: '',
}

describe('chatRequestSchema', () => {
  it('accepts a bounded experiment request', () => {
    const result = chatRequestSchema.safeParse({
      conversationId: 'test-conversation',
      modelId: 'test-model',
      promptMode: 'full',
      temperature: 0.4,
      messages: [{ role: 'user', content: 'Create a plan.' }],
      context,
    })

    expect(result.success).toBe(true)
  })

  it('rejects an empty message and out-of-range temperature', () => {
    const result = chatRequestSchema.safeParse({
      conversationId: 'test-conversation',
      modelId: 'test-model',
      promptMode: 'full',
      temperature: 3,
      messages: [{ role: 'user', content: '   ' }],
      context,
    })

    expect(result.success).toBe(false)
  })
})
