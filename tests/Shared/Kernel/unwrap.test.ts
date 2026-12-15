import { describe, expect, it } from 'vitest'
import { err } from '../../../src/Shared/Kernel/err'
import { ok } from '../../../src/Shared/Kernel/ok'
import { unwrap } from '../../../src/Shared/Kernel/unwrap'

describe('unwrap', () => {
  it('answers with what a channel told, null included', () => {
    expect(unwrap(ok('fp-ana'))).toBe('fp-ana')
    expect(unwrap(ok(null))).toBeNull()
  })

  it('throws for a failure, which a channel that cannot fail never answers', () => {
    expect(() => unwrap(err('ipc'))).toThrow('a channel that cannot fail answered with a failure')
  })
})
