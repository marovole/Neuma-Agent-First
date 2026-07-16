import { describe, expect, it } from 'vitest'
import type { NutritionContext } from '../../shared/types.js'
import { compilePrompt, PROMPT_VERSION } from '../prompt-compiler.js'

const context: NutritionContext = {
  currentGoal: 'Improve afternoon energy',
  currentTask: 'Create a first-week plan',
  age: '48',
  gender: 'female',
  lifeStage: 'perimenopause',
  bodyState: '',
  dietaryPattern: 'Breakfast is often coffee and bread',
  supplements: '',
  conditions: '',
  medications: '',
  allergies: 'No known food allergies',
  city: 'Shanghai',
  timezone: 'Asia/Shanghai',
  localTime: '2026-07-16 17:30',
  season: 'summer',
  familyContext: 'Shares dinner with family',
  workContext: 'Meeting-heavy office work',
  planVersion: '',
  planStatus: 'not started',
  adoptedActions: '',
  observedResults: '',
  confirmedMemories: 'Prefers tofu',
  revokedFacts: 'Do not reuse a previous claim about dairy intolerance',
}

describe('compilePrompt', () => {
  it('builds a deterministic full prompt with explicit fact states', async () => {
    const first = await compilePrompt('full', context)
    const second = await compilePrompt('full', context)

    expect(PROMPT_VERSION).toBe('single-nutritionist-v1.0')
    expect(first.content).toContain('<runtime_context>')
    expect(first.content).toContain('Improve afternoon energy')
    expect(first.content).toContain('Do not reuse a previous claim')
    expect(first.content).toContain('"state": "unknown"')
    expect(first.promptHash).toHaveLength(64)
    expect(first.templateHash).toHaveLength(64)
    expect(first).toEqual(second)
  })

  it('keeps bare mode free of system prompt and runtime context', async () => {
    const compiled = await compilePrompt('bare', context)

    expect(compiled.content).toBe('')
    expect(compiled.promptHash).toBe('')
    expect(compiled.templateHash).toHaveLength(64)
  })
})
