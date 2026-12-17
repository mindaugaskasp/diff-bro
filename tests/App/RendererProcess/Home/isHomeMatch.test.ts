import { describe, expect, it } from 'vitest'
import { isHomeMatch } from '../../../../src/App/RendererProcess/Home/isHomeMatch'

describe("Home's search", () => {
  it('matches everything when empty', () => {
    expect(isHomeMatch(['Anything'], '')).toBe(true)
  })

  it('matches a word containing the query, whatever its case', () => {
    expect(isHomeMatch(['Release Notes', 'Received', 'JSON', 'infra'], 'json')).toBe(true)
  })

  it('misses when no word has it', () => {
    expect(isHomeMatch(['Release Notes', 'Diff', 'Plain text'], 'draft')).toBe(false)
  })
})
