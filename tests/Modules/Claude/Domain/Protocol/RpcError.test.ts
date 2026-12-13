import { describe, expect, it } from 'vitest'
import { RpcError } from '../../../../../src/Modules/Claude/Domain/Protocol/RpcError'

describe('RpcError', () => {
  it('carries its code beside its message', () => {
    const fault = new RpcError(-32_601, 'Method not found')
    expect(fault).toBeInstanceOf(Error)
    expect(fault.rpcCode).toBe(-32_601)
    expect(fault.message).toBe('Method not found')
    expect(fault.name).toBe('RpcError')
  })
})
