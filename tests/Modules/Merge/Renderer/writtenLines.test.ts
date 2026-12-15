import { describe, expect, it } from 'vitest'
import { writtenLines } from '../../../../src/Modules/Merge/Renderer/writtenLines'
import { fakeEditor } from '../../../Characterisation/Merge/fakeEditor'
import { mergeEditorOf } from './mergeScene'

const LAST_LINE = { startLineNumber: 2, startColumn: 1, endLineNumber: 2, endColumn: 5 }

describe('writtenLines', () => {
  it('replaces a region on the last line without adding an ending the file did not have', () => {
    const fake = fakeEditor('head\nours', false)
    const editor = mergeEditorOf(fake)
    const lines = ['theirs', 'more']
    expect(writtenLines({ editor, range: LAST_LINE, lines, isEmpty: false })).toBe(2)
    expect(fake.text()).toBe('head\ntheirs\nmore')
  })

  it('empties a region on the last line', () => {
    const fake = fakeEditor('head\nours', false)
    const editor = mergeEditorOf(fake)
    expect(writtenLines({ editor, range: LAST_LINE, lines: [], isEmpty: false })).toBe(0)
    expect(fake.text()).toBe('head\n')
  })
})
