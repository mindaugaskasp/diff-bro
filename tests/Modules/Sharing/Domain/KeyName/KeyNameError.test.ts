import { describe, expect, it } from 'vitest'
import { KeyNameError } from '../../../../../src/Modules/Sharing/Domain/KeyName/KeyNameError'
import { DomainError } from '../../../../../src/Shared/Kernel/DomainError'

describe('KeyNameError', () => {
  it.each(['empty', 'too-long', 'taken'] as const)('says a name is %s', (problem) => {
    const fault = new KeyNameError(problem)
    expect(fault).toBeInstanceOf(DomainError)
    expect(fault.code).toBe(`name-${problem}`)
    expect(fault.message).toBe(`name-${problem}`)
  })
})
