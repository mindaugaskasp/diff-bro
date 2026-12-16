import { describe, expect, it } from 'vitest'
import { isFormattableLanguage } from '../../../../../src/Modules/TextTools/Domain/TextFormat/isFormattableLanguage'

describe('isFormattableLanguage', () => {
  it.each(['json', 'xml', 'sql', 'plaintext', ''])('offers Format for %j', (language) => {
    expect(isFormattableLanguage(language)).toBe(true)
  })

  it.each(['mermaid', 'php', 'yaml', 'markdown'])('offers no Format for %j', (language) => {
    expect(isFormattableLanguage(language)).toBe(false)
  })
})
