import { describe, expect, it } from 'vitest'
import { rowColorHex } from '../../../../../src/Modules/Snippets/Domain/RowColor/rowColorHex'
import { rowColorId } from '../../../../../src/Modules/Snippets/Domain/RowColor/rowColorId'
import { ROW_COLORS } from '../../../../../src/Modules/Snippets/Domain/RowColor/rowColors'

// The stored value is a NAME, and only a name from this list is a colour. It
// arrives from a persisted library that a reader can hand-edit, so everything
// else — including a key inherited from Object — resolves to no colour at all.
describe('rowColorId', () => {
  it('accepts every id in the palette', () => {
    for (const color of ROW_COLORS) expect(rowColorId(color.id)).toBe(color.id)
  })

  it('refuses anything that is not one of them', () => {
    for (const bad of [null, undefined, '', 'puce', '#e9687e', 42, {}, ['blue']]) {
      expect(rowColorId(bad)).toBeNull()
    }
  })

  it('refuses an inherited key', () => {
    expect(rowColorId('constructor')).toBeNull()
    expect(rowColorId('toString')).toBeNull()
    expect(rowColorId('__proto__')).toBeNull()
  })
})

describe('rowColorHex', () => {
  it('gives the palette hex for a stored id, and null for anything else', () => {
    expect(rowColorHex('blue')).toBe('#299ff4')
    expect(rowColorHex('nope')).toBeNull()
    expect(rowColorHex(null)).toBeNull()
  })
})

// Six, spread around the hue circle — the whole reason a picker of twenty was
// rejected. A future edit that adds a near-neighbour should have to argue with
// this test rather than slip past it.
describe('the palette itself', () => {
  it('is six colours, each with an id, a hex and a label key', () => {
    expect(ROW_COLORS).toHaveLength(6)
    for (const color of ROW_COLORS) {
      expect(color.id).toMatch(/^[a-z]+$/u)
      expect(color.hex).toMatch(/^#[0-9a-f]{6}$/u)
      expect(color.labelKey).toBe(`rowColor.${color.id}`)
    }
  })

  it('has no two ids or hexes the same', () => {
    expect(new Set(ROW_COLORS.map((color) => color.id)).size).toBe(6)
    expect(new Set(ROW_COLORS.map((color) => color.hex)).size).toBe(6)
  })
})
