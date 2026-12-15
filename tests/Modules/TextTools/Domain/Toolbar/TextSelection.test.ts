import { describe, expect, it } from 'vitest'
import { TextSelection } from '../../../../../src/Modules/TextTools/Domain/Toolbar/TextSelection'

const rangeOf = (selection: TextSelection): [string, number, number] => [
  selection.text,
  selection.start,
  selection.end
]

describe('TextSelection', () => {
  it('reads what is selected', () => {
    expect(new TextSelection('one two', 4, 7).picked).toBe('two')
    expect(new TextSelection('one two', 3, 3).picked).toBe('')
  })

  it('grows to whole lines', () => {
    expect(rangeOf(new TextSelection('ab\ncd\nef', 4, 4).wholeLines())).toEqual([
      'ab\ncd\nef',
      3,
      5
    ])
    expect(rangeOf(new TextSelection('ab\ncd\nef', 1, 7).wholeLines())).toEqual([
      'ab\ncd\nef',
      0,
      8
    ])
    expect(rangeOf(new TextSelection('', 0, 0).wholeLines())).toEqual(['', 0, 0])
  })

  it('stops a line at the break the selection ends on', () => {
    expect(rangeOf(new TextSelection('ab\ncd', 0, 2).wholeLines())).toEqual(['ab\ncd', 0, 2])
    expect(rangeOf(new TextSelection('ab\ncd', 3, 3).wholeLines())).toEqual(['ab\ncd', 3, 5])
  })

  it('replaces the selection and lands the new one where it is told', () => {
    expect(rangeOf(new TextSelection('one two', 4, 7).replaceWith('2', 0, 3))).toEqual([
      'one 2',
      0,
      3
    ])
  })

  it('rewrites the selection and keeps the replacement selected', () => {
    expect(rangeOf(new TextSelection('one two', 4, 7).rewrite('three'))).toEqual([
      'one three',
      4,
      9
    ])
    expect(rangeOf(new TextSelection('one two', 4, 7).rewrite(''))).toEqual(['one ', 4, 4])
  })

  it('wraps, and unwraps a selection that carries the markers', () => {
    const wrapped = new TextSelection('say hi', 4, 6).wrap('<', '>>')
    expect(rangeOf(wrapped)).toEqual(['say <hi>>', 5, 7])
    expect(rangeOf(new TextSelection('say <hi>>', 4, 9).wrap('<', '>>'))).toEqual(['say hi', 4, 6])
  })

  it('unwraps markers that sit just outside the selection', () => {
    expect(rangeOf(new TextSelection('say <hi>>', 5, 7).wrap('<', '>>'))).toEqual(['say hi', 4, 6])
  })

  it('does not take a selection shorter than both markers for a wrapped one', () => {
    expect(rangeOf(new TextSelection('**', 0, 2).wrap('**', '**'))).toEqual(['******', 2, 4])
  })

  it('wraps a block on its own lines', () => {
    expect(rangeOf(new TextSelection('a x b', 2, 3).wrapBlock('[[', ']]'))).toEqual([
      'a [[\nx\n]] b',
      5,
      6
    ])
  })

  it('inserts a block on a line of its own', () => {
    const pick = { offset: 1, length: 2 }
    expect(rangeOf(new TextSelection('ab', 2, 2).insertBlock('XYZ', pick))).toEqual([
      'ab\nXYZ',
      4,
      6
    ])
    expect(rangeOf(new TextSelection('ab\n', 3, 3).insertBlock('XYZ', pick))).toEqual([
      'ab\nXYZ',
      4,
      6
    ])
    expect(rangeOf(new TextSelection('', 0, 0).insertBlock('XYZ', pick))).toEqual(['XYZ', 1, 3])
  })
})
