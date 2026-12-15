import { describe, expect, it } from 'vitest'
import { isHomeMatch } from '../../../../src/App/RendererProcess/Home/isHomeMatch'

describe("Home's search", () => {
  it('matches everything when empty', () => {
    expect(isHomeMatch('Anything', '')).toBe(true)
  })

  it('matches a name containing the query, whatever its case', () => {
    expect(isHomeMatch('Release Notes', 'notes')).toBe(true)
  })

  it('misses a name without it', () => {
    expect(isHomeMatch('Release Notes', 'draft')).toBe(false)
  })
})
