import { describe, expect, it } from 'vitest'
import { cardPixels } from '../../../../src/Modules/QuickLook/Domain/cardPixels'
import { cardSizeForQuery } from '../../../../src/Modules/QuickLook/Domain/cardSizeForQuery'

const FULL = { width: 760, height: 480 }

describe('the card as typing leaves it', () => {
  it('grows to fit up to six results and never shrinks while the field holds text', () => {
    const two = cardSizeForQuery({ kind: 'bare' }, { rows: 2, isEmpty: false })
    expect(two).toEqual({ kind: 'fit', rows: 2 })
    const nine = cardSizeForQuery(two, { rows: 9, isEmpty: false })
    expect(nine).toEqual({ kind: 'fit', rows: 6 })
    expect(cardSizeForQuery(nine, { rows: 1, isEmpty: false })).toEqual({ kind: 'fit', rows: 6 })
  })

  it('collapses when the field is emptied, and keeps a full card full otherwise', () => {
    expect(cardSizeForQuery({ kind: 'fit', rows: 3 }, { rows: 8, isEmpty: true })).toEqual({
      kind: 'bare'
    })
    expect(cardSizeForQuery({ kind: 'full' }, { rows: 8, isEmpty: true })).toEqual({ kind: 'bare' })
    expect(cardSizeForQuery({ kind: 'full' }, { rows: 1, isEmpty: false })).toEqual({
      kind: 'full'
    })
  })
})

describe('the card in pixels', () => {
  it('is the full card’s width at every height, so opening a tool only grows it down', () => {
    expect(cardPixels({ kind: 'bare' }, FULL)).toEqual({ width: 760, height: 70 })
    expect(cardPixels({ kind: 'fit', rows: 2 }, FULL)).toEqual({ width: 760, height: 196 })
    expect(cardPixels({ kind: 'full' }, FULL)).toBe(FULL)
  })

  it('never outgrows the full card on a small display', () => {
    expect(cardPixels({ kind: 'fit', rows: 6 }, { width: 420, height: 320 })).toEqual({
      width: 420,
      height: 320
    })
  })
})
