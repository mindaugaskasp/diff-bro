import { describe, expect, it } from 'vitest'
import { InputError } from '../../../../../src/Modules/Claude/Domain/Input/InputError'
import { parseFormat } from '../../../../../src/Modules/Claude/Domain/Input/parseFormat'

describe('parseFormat', () => {
  it('asks for both sides when no arguments came at all', () => {
    expect(parseFormat(undefined)).toBe('sides')
    expect(parseFormat(null)).toBe('sides')
  })

  it('asks for both sides when no format is named', () => {
    expect(parseFormat({})).toBe('sides')
  })

  it('takes a unified diff when one is named', () => {
    expect(parseFormat({ format: 'unified' })).toBe('unified')
  })

  it('refuses a format it does not know', () => {
    expect(() => parseFormat({ format: 'html' })).toThrow(InputError)
  })
})
