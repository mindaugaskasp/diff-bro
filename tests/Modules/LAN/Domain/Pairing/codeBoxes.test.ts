import { describe, expect, it } from 'vitest'
import { codeBoxes } from '../../../../../src/Modules/LAN/Domain/Pairing/codeBoxes'
import { normalizeCode } from '../../../../../src/Modules/LAN/Domain/Pairing/normalizeCode'

describe('codeBoxes', () => {
  it('shows six empty boxes, the first one next, before anything is typed', () => {
    expect(codeBoxes('')).toEqual({ characters: ['', '', '', '', '', ''], nextIndex: 0 })
  })

  it('fills the boxes in order, in capitals, and marks the one after them next', () => {
    expect(codeBoxes('k7m')).toEqual({ characters: ['K', '7', 'M', '', '', ''], nextIndex: 3 })
  })

  it('drops spaces and dashes', () => {
    expect(codeBoxes('ab-c 2')).toEqual({ characters: ['A', 'B', 'C', '2', '', ''], nextIndex: 4 })
  })

  it('drops a character outside the code alphabet', () => {
    expect(codeBoxes('a0O1iLu!b')).toEqual({
      characters: ['A', 'B', '', '', '', ''],
      nextIndex: 2
    })
  })

  it('marks no box next once all six are filled, and shows no more than six', () => {
    expect(codeBoxes('ABC234Z')).toEqual({
      characters: ['A', 'B', 'C', '2', '3', '4'],
      nextIndex: null
    })
  })

  it('shows exactly what a whole code normalises to', () => {
    const typed = 'abc 234'
    expect(codeBoxes(typed).characters.join('')).toBe(normalizeCode(typed))
  })
})
