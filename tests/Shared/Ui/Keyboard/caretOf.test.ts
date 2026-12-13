import { describe, expect, it } from 'vitest'
import { caretOf } from '../../../../src/Shared/Ui/Keyboard/caretOf'

describe('where the caret is', () => {
  it('is read off a field, its end being its start where none is said', () => {
    expect([
      caretOf({ selectionStart: 2, selectionEnd: 4, value: 'abcdef' }),
      caretOf({ selectionStart: 3 }),
      caretOf({ selectionStart: 1, selectionEnd: 'x', value: 7 })
    ]).toEqual([
      { start: 2, end: 4, length: 6 },
      { start: 3, end: 3, length: 0 },
      { start: 1, end: 1, length: 0 }
    ])
  })

  it('is nowhere in what is no field', () => {
    expect([
      caretOf(null),
      caretOf('field'),
      caretOf({}),
      caretOf({ selectionStart: null })
    ]).toEqual([null, null, null, null])
  })
})
