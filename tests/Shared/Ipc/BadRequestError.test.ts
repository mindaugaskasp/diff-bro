import { describe, expect, it } from 'vitest'
import { BadRequestError } from '../../../src/Shared/Ipc/BadRequestError'

describe('BadRequestError', () => {
  it('names the channel and nothing of the request', () => {
    const refusal = new BadRequestError('vault:save')
    expect(refusal).toBeInstanceOf(Error)
    expect(refusal.name).toBe('BadRequestError')
    expect(refusal.message).toBe('bad-request: vault:save')
  })
})
