import { describe, expect, it } from 'vitest'
import { config } from 'zod'
import { z } from '../../../src/Shared/Kernel/z'

describe('z', () => {
  it('runs Zod without the Function constructor', () => {
    expect(config().jitless).toBe(true)
  })

  it('parses an object schema with the Function constructor forbidden', () => {
    const allowed = globalThis.Function
    let constructions = 0
    globalThis.Function = new Proxy(allowed, {
      construct: (): never => {
        constructions += 1
        throw new EvalError('refused by the content security policy')
      }
    })
    try {
      const EntrySchema = z.object({ name: z.string().max(8), tags: z.array(z.string()).max(2) })
      expect(EntrySchema.safeParse({ name: 'notes', tags: ['a'] }).success).toBe(true)
      expect(EntrySchema.safeParse({ name: 'far too long', tags: [] }).success).toBe(false)
    } finally {
      globalThis.Function = allowed
    }
    expect(constructions).toBe(0)
  })
})
