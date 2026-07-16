import { afterEach, describe, expect, it } from 'vitest'
import { hasCredential, type ModelTarget } from '../model-registry.js'

const apiKeyEnv = 'NEUMA_TEST_API_KEY'

function createTarget(baseUrl: string): ModelTarget {
  return {
    id: 'test-model',
    label: 'Test model',
    provider: 'Test provider',
    baseUrl,
    model: 'test/model',
    apiKeyEnv,
    reasoningStyle: 'none',
    reasoningEffort: 'none',
    maxTokens: 1000,
  }
}

afterEach(() => {
  delete process.env[apiKeyEnv]
})

describe('hasCredential', () => {
  it('accepts local targets without an API key', () => {
    expect(hasCredential(createTarget('http://localhost:11434/v1'))).toBe(true)
  })

  it('requires an API key for remote targets', () => {
    const target = createTarget('https://api.example.com/v1')

    expect(hasCredential(target)).toBe(false)

    process.env[apiKeyEnv] = 'configured'
    expect(hasCredential(target)).toBe(true)
  })
})
