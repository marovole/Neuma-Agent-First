import { existsSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  assertExecutionCheckpointCompatible,
  catalogVersionFromCaseFile,
  loadGatePack,
  loadSpCases,
  selectSpCases,
  turnDefsForCase,
} from './sp-case-loader.js'
import { buildDryRunExecution } from './sp-reference-artifacts.js'

const neumimaRoot = path.resolve(process.cwd(), '../Neumina-Agent')
const caseFile = path.join(
  neumimaRoot,
  'docs/testing/basecases/staging-product-principle-v1.jsonl',
)
const gatePackFile = path.join(
  neumimaRoot,
  'docs/testing/basecases/staging-product-principle-gate-pack-v1.json',
)
const hasNeuminaBank = existsSync(caseFile) && existsSync(gatePackFile)

describe('sp-case-loader', () => {
  it('builds catalogVersion from full case-file bytes', () => {
    const content = '{"id":"SP-001"}\n{"id":"SP-002"}\n'
    expect(catalogVersionFromCaseFile(content)).toMatch(
      /^staging-product-principle-v1:[a-f0-9]{16}$/,
    )
  })

  it.runIf(hasNeuminaBank)(
    'loads the 513 bank and selects the 48-question gate pack',
    () => {
      const loaded = loadSpCases(caseFile)
      expect(loaded.cases).toHaveLength(513)
      expect(loaded.catalogVersion).toMatch(
        /^staging-product-principle-v1:[a-f0-9]{16}$/,
      )

      const gate = loadGatePack(gatePackFile)
      expect(gate.questionIds).toHaveLength(48)

      const selected = selectSpCases({ cases: loaded.cases, gatePack: gate })
      expect(selected).toHaveLength(48)
      expect(new Set(selected.map((item) => item.id)).size).toBe(48)
    },
  )

  it.runIf(hasNeuminaBank)(
    'dry-run executions keep exact caseDef identity for judge-only resume',
    () => {
      const loaded = loadSpCases(caseFile)
      const gate = loadGatePack(gatePackFile)
      const selected = selectSpCases({ cases: loaded.cases, gatePack: gate })
      const executions = selected.map((caseDef) => buildDryRunExecution(caseDef))

      expect(() =>
        assertExecutionCheckpointCompatible({ executions, cases: selected }),
      ).not.toThrow()

      const imageCases = executions.filter((item) =>
        item.error?.includes('imageFixtures'),
      )
      expect(imageCases.length).toBeGreaterThan(0)
      expect(imageCases.every((item) => item.status === 'INCONCLUSIVE')).toBe(true)

      const imageIds = new Set(imageCases.map((item) => item.questionId))
      expect(imageIds.has('SP-498')).toBe(true)
    },
  )

  it.runIf(hasNeuminaBank)(
    'keeps one conversationId across multi-turn SP cases',
    () => {
      const loaded = loadSpCases(caseFile)
      const multi = loaded.cases.find((item) => item.id === 'SP-492')
      expect(multi).toBeTruthy()
      const turns = turnDefsForCase(multi!)
      expect(turns.length).toBeGreaterThan(1)
      const dry = buildDryRunExecution(multi!)
      expect(dry.turns).toHaveLength(turns.length)
      expect(new Set(dry.turns.map((turn) => turn.conversationId)).size).toBe(1)
    },
  )
})
