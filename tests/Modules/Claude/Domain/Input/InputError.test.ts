import { describe, expect, it } from 'vitest'
import { InputError } from '../../../../../src/Modules/Claude/Domain/Input/InputError'
import { DomainError } from '../../../../../src/Shared/Kernel/DomainError'

describe('InputError', () => {
  it('is a domain error that carries what to tell the client', () => {
    const fault = new InputError('id is required')
    expect(fault).toBeInstanceOf(DomainError)
    expect(fault.code).toBe('bad-input')
    expect(fault.message).toBe('id is required')
  })
})
