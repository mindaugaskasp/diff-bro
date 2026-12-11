import { describe, expect, it } from 'vitest'
import { SNIPPET_FILE_ERROR_KEYS } from '../../../../src/Modules/Clipboard/Domain/snippetFileErrorKeys'
import { createTranslator } from '../../../../src/Shared/I18n/createTranslator'

describe('SNIPPET_FILE_ERROR_KEYS', () => {
  it('names a sentence in the catalogue for every refusal', () => {
    const translate = createTranslator('en')
    expect(translate(SNIPPET_FILE_ERROR_KEYS.nothing)).toBe('Nothing to copy.')
    expect(translate(SNIPPET_FILE_ERROR_KEYS.secret)).toBe(
      "Secret snippets can't be copied as a file — use Copy content."
    )
    expect(translate(SNIPPET_FILE_ERROR_KEYS.empty)).toBe(
      'That snippet is empty — nothing to copy.'
    )
  })
})
