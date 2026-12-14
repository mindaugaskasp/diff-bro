import { describe, expect, it } from 'vitest'
import { sideOf } from '../../../../src/App/RendererProcess/Comparison/sideOf'

describe('sideOf', () => {
  it('reads a file main answered as a side', () => {
    const answer = { name: 'a.txt', path: '/a.txt', content: 'a', error: 'too-big', message: 'Big' }
    expect(sideOf(answer)).toEqual(answer)
  })

  it('reads a side with what main left out, or sent in another shape, as missing', () => {
    expect(sideOf({ name: 7, path: null, content: 'a' })).toEqual({
      name: '',
      path: null,
      content: 'a',
      error: undefined,
      message: undefined
    })
  })

  it('reads no answer as no side', () => {
    expect([sideOf(null), sideOf(undefined)]).toEqual([null, null])
  })
})
