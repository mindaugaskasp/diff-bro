// A side is good only if the REAL adapter registry picks the format it claims to be.
import { describe, expect, it } from 'vitest'
import { externalDiffs, savedDiffs } from '../../scripts/lib/seedData.mjs'
import { adapterFor as resolveAdapter } from '../../src/App/RendererProcess/Comparison/adapterFor'

type SeededDiff = ReturnType<typeof savedDiffs>[number] | ReturnType<typeof externalDiffs>[number]
type SeededSide = SeededDiff['payload']['left']

const NOW = Date.UTC(2026, 6, 1)
const allEntries = (): SeededDiff[] => [...savedDiffs(NOW), ...externalDiffs(NOW)]
const sidesOf = (entry: SeededDiff): SeededSide[] => [entry.payload.left, entry.payload.right]
const byName = (name: string): SeededDiff | undefined =>
  allEntries().find((entry) => entry.name === name)
const fieldOf = (side: SeededSide, field: 'content' | 'sheets'): unknown => Reflect.get(side, field)
const sheetCount = (carried: unknown): number => (Array.isArray(carried) ? carried.length : 0)

function workbookSides(): readonly [SeededSide, SeededSide] {
  const workbook = byName('Q3 budget workbook')
  if (!workbook) throw new Error('the seed has no workbook')
  return [workbook.payload.left, workbook.payload.right]
}

describe('seeded diffs render as the format their filename claims', () => {
  it('has a workbook entry to check', () => {
    expect(byName('Q3 budget workbook')).toBeTruthy()
  })

  // The saved workbook once opened as one line reading "(spreadsheet)" on both sides.
  it('opens the .xlsx pair as a grid, not as text', () => {
    for (const side of workbookSides()) {
      expect(side.name).toMatch(/\.xlsx$/)
      expect(resolveAdapter(side).id).toBe('xlsx')
      expect(sheetCount(resolveAdapter(side).comparableOf(side)['sheets'])).toBeGreaterThan(0)
    }
  })

  it('gives the workbook two sides that actually differ', () => {
    const [left, right] = workbookSides()
    const adapter = resolveAdapter(left)
    expect(adapter.isSameContent(adapter.comparableOf(left), adapter.comparableOf(right))).toBe(
      false
    )
  })

  it('never stands a placeholder in for real content', () => {
    for (const side of allEntries().flatMap(sidesOf)) {
      expect(fieldOf(side, 'content') ?? '').not.toMatch(/^\((spreadsheet|xlsx|binary|image)\)$/i)
    }
  })

  it('every seeded side resolves to an adapter that can read it', () => {
    for (const side of allEntries().flatMap(sidesOf)) {
      const adapter = resolveAdapter(side)
      expect(adapter.id).toBeTruthy()
      if (adapter.id === 'text') expect(typeof fieldOf(side, 'content')).toBe('string')
      if (adapter.id === 'xlsx') expect(Array.isArray(fieldOf(side, 'sheets'))).toBe(true)
    }
  })
})
