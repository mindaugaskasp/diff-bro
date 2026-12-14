import { describe, expect, it } from 'vitest'
import { presentOf } from '../../../src/Shared/Kernel/presentOf'

describe('presentOf', () => {
  it('answers with what is there, falsy or not', () => {
    const field = { tags: ['a'] }
    expect(presentOf(field, 'the field')).toBe(field)
    expect(presentOf(0, 'a count')).toBe(0)
    expect(presentOf('', 'a name')).toBe('')
  })

  it('throws, naming what is missing, for null and undefined', () => {
    expect(() => presentOf(null, 'the tag field')).toThrow('the tag field is not there')
    expect(() => {
      presentOf(undefined, 'the tag field')
    }).toThrow('the tag field is not there')
  })
})
