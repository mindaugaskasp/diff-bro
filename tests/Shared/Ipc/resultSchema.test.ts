import { describe, expect, expectTypeOf, it } from 'vitest'
import { resultSchema } from '../../../src/Shared/Ipc/resultSchema'
import type { Result } from '../../../src/Shared/Kernel/Result'
import { z } from '../../../src/Shared/Kernel/z'

const SavedSchema = resultSchema(z.object({ id: z.string() }), z.enum(['locked', 'missing']))

describe('resultSchema', () => {
  it('accepts a success carrying the value schema', () => {
    expect(SavedSchema.parse({ ok: true, value: { id: 'e-1' } })).toEqual({
      ok: true,
      value: { id: 'e-1' }
    })
  })

  it('accepts a failure carrying a known code', () => {
    expect(SavedSchema.parse({ ok: false, error: 'locked' })).toEqual({
      ok: false,
      error: 'locked'
    })
  })

  it.each([
    ['an unknown error code', { ok: false, error: 'exploded' }],
    ['a success with the wrong value', { ok: true, value: { id: 7 } }],
    ['a success that carries an error instead', { ok: true, error: 'locked' }],
    ['a response with no discriminant', { value: { id: 'e-1' } }],
    ['a legacy bare payload', { id: 'e-1' }]
  ])('refuses %s', (_label, response) => {
    expect(SavedSchema.safeParse(response).success).toBe(false)
  })

  it('infers a Result', () => {
    expectTypeOf<z.output<typeof SavedSchema>>().toExtend<
      Result<{ id: string }, 'locked' | 'missing'>
    >()
  })
})
