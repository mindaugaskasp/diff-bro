import { describe, expect, it } from 'vitest'
import { boundPort } from '../../../../../src/Modules/LAN/Infrastructure/Connection/boundPort'

describe('boundPort', () => {
  it('reads the port a TCP server is bound to', () => {
    expect(boundPort({ address: '127.0.0.1', family: 'IPv4', port: 4000 })).toBe(4000)
  })

  it('has no port for a pipe, or for a server not listening', () => {
    expect(boundPort('/tmp/diffbro.sock')).toBe(0)
    expect(boundPort(null)).toBe(0)
  })
})
