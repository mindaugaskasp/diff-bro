import { describe, expect, it } from 'vitest'
import { boundaryFindings, cycleKey, cycleKeysOf } from '../../scripts/lib/importCycles.mjs'

const CYCLE = { name: 'no-circular', severity: 'error' }
const BOUNDARY = { name: 'module-isolation', severity: 'error' }

describe('cycleKey', () => {
  it('is the same wherever the walk entered the cycle', () => {
    expect(cycleKey(['a.js', 'b.js', 'c.js'])).toBe(cycleKey(['c.js', 'a.js', 'b.js']))
  })

  it('differs when a member differs', () => {
    expect(cycleKey(['a.js', 'b.js'])).not.toBe(cycleKey(['a.js', 'z.js']))
  })
})

describe('cycleKeysOf', () => {
  it('keys a cycle by its members, whichever file reported it', () => {
    const fromFirst = [
      { from: 'a.js', to: 'b.js', rule: CYCLE, cycle: [{ name: 'b.js' }, { name: 'a.js' }] }
    ]
    const fromSecond = [
      { from: 'b.js', to: 'a.js', rule: CYCLE, cycle: [{ name: 'a.js' }, { name: 'b.js' }] }
    ]
    expect(cycleKeysOf(fromFirst)).toEqual(['a.js | b.js'])
    expect(cycleKeysOf(fromSecond)).toEqual(cycleKeysOf(fromFirst))
  })

  it('reports a cycle once however many of its edges were flagged', () => {
    const violations = [
      { from: 'a.js', to: 'b.js', rule: CYCLE, cycle: [{ name: 'b.js' }, { name: 'a.js' }] },
      { from: 'b.js', to: 'a.js', rule: CYCLE, cycle: [{ name: 'a.js' }, { name: 'b.js' }] }
    ]
    expect(cycleKeysOf(violations)).toHaveLength(1)
  })

  it('keeps two cycles that share a member apart', () => {
    const violations = [
      { from: 'a.js', to: 'b.js', rule: CYCLE, cycle: [{ name: 'b.js' }, { name: 'a.js' }] },
      { from: 'a.js', to: 'c.js', rule: CYCLE, cycle: [{ name: 'c.js' }, { name: 'a.js' }] }
    ]
    expect(cycleKeysOf(violations)).toEqual(['a.js | b.js', 'a.js | c.js'])
  })

  it('does not count a file that imports itself', () => {
    const recursive = [
      { from: 'JsonTree.vue', to: 'JsonTree.vue', rule: CYCLE, cycle: [{ name: 'JsonTree.vue' }] }
    ]
    expect(cycleKeysOf(recursive)).toEqual([])
  })

  it('reads a cycle written as plain paths', () => {
    expect(
      cycleKeysOf([{ from: 'a.js', to: 'b.js', rule: CYCLE, cycle: ['b.js', 'a.js'] }])
    ).toEqual(['a.js | b.js'])
  })

  it('ignores a violation of another rule', () => {
    expect(cycleKeysOf([{ from: 'a.js', to: 'b.js', rule: BOUNDARY }])).toEqual([])
  })
})

describe('boundaryFindings', () => {
  it('names the rule and both ends', () => {
    const crossing = [
      { from: 'src/Modules/Vault/Domain/Entry.ts', to: 'src/Modules/Mail/index.ts', rule: BOUNDARY }
    ]
    expect(boundaryFindings(crossing)).toEqual([
      'module-isolation: src/Modules/Vault/Domain/Entry.ts → src/Modules/Mail/index.ts'
    ])
  })

  it('names an orphan once', () => {
    const orphan = [
      {
        from: 'src/Shared/Kernel/Lost.ts',
        to: 'src/Shared/Kernel/Lost.ts',
        rule: { name: 'no-orphans', severity: 'error' }
      }
    ]
    expect(boundaryFindings(orphan)).toEqual(['no-orphans: src/Shared/Kernel/Lost.ts'])
  })

  it('leaves cycles to the ratchet', () => {
    expect(boundaryFindings([{ from: 'a.js', to: 'b.js', rule: CYCLE, cycle: [] }])).toEqual([])
  })
})
