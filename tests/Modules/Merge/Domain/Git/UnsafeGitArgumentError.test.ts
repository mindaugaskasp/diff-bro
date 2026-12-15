import { describe, expect, it } from 'vitest'
import { UnsafeGitArgumentError } from '../../../../../src/Modules/Merge/Domain/Git/UnsafeGitArgumentError'
import { DomainError } from '../../../../../src/Shared/Kernel/DomainError'

describe('UnsafeGitArgumentError', () => {
  it.each(['revision', 'path', 'stage', 'ref'] as const)('names an unsafe %s', (unsafe) => {
    const fault = new UnsafeGitArgumentError(unsafe)
    expect(fault).toBeInstanceOf(DomainError)
    expect(fault.code).toBe(`unsafe-${unsafe}`)
    expect(fault.message).toBe(`unsafe-${unsafe}`)
  })
})
