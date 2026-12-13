import { describe, expect, it } from 'vitest'
import { isLoadedSide } from '../../../../src/App/RendererProcess/Cli/isLoadedSide'

describe('isLoadedSide', () => {
  it('takes a named side with its optional fields in their kinds', () => {
    expect(isLoadedSide({ name: 'a.txt' })).toBe(true)
    expect(isLoadedSide({ name: 'a.txt', path: null, edited: true, error: 'binary' })).toBe(true)
  })

  it('refuses a side whose fields are of another kind', () => {
    expect(isLoadedSide({ name: 'a.txt', edited: 'yes' })).toBe(false)
    expect(isLoadedSide({ name: 'a.txt', error: 5 })).toBe(false)
    expect(isLoadedSide({ name: 'a.txt', path: 1 })).toBe(false)
    expect(isLoadedSide({ path: '/a.txt' })).toBe(false)
  })

  it('refuses what is not an object', () => {
    expect(isLoadedSide('/a.txt')).toBe(false)
    expect(isLoadedSide(null)).toBe(false)
  })
})
