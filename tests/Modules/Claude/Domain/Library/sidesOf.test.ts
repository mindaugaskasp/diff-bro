import { describe, expect, it } from 'vitest'
import { sidesOf } from '../../../../../src/Modules/Claude/Domain/Library/sidesOf'

const EMPTY = { name: '', text: '' }

describe('sidesOf', () => {
  it('reads two files by their names and contents', () => {
    const payload = { left: { name: 'a.txt', content: 'one' }, right: { name: 7, content: 2 } }
    expect(sidesOf(payload)).toEqual({
      left: { name: 'a.txt', text: 'one' },
      right: { name: '7', text: '2' }
    })
  })

  it('reads the pasted texts in paste mode, whatever files are there', () => {
    const payload = {
      mode: 'paste',
      left: { name: 'a.txt', content: 'file' },
      pasteLeft: 'typed',
      pasteLeftName: 'mine',
      pasteRight: 'other',
      pasteRightName: 'theirs'
    }
    expect(sidesOf(payload)).toEqual({
      left: { name: 'mine', text: 'typed' },
      right: { name: 'theirs', text: 'other' }
    })
  })

  it('falls back to the pasted text for a side with no file content', () => {
    const payload = { left: { name: 'a.txt', content: null }, right: {}, pasteLeft: 'typed' }
    expect(sidesOf(payload)).toEqual({ left: { name: '', text: 'typed' }, right: EMPTY })
  })

  it.each([[null], [undefined], ['text'], [7], [[]], [{ left: 'x', right: [] }]])(
    'reads %j as two empty sides',
    (payload) => {
      expect(sidesOf(payload)).toEqual({ left: EMPTY, right: EMPTY })
    }
  )

  it('keeps an empty file as a file', () => {
    expect(sidesOf({ left: { name: 'a', content: '' }, pasteLeft: 'typed' }).left).toEqual({
      name: 'a',
      text: ''
    })
  })
})
