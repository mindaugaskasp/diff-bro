import { describe, expect, expectTypeOf, it } from 'vitest'
import { err } from '../../../src/Shared/Kernel/err'
import { ok } from '../../../src/Shared/Kernel/ok'
import type { Result } from '../../../src/Shared/Kernel/Result'

function halve(count: number): Result<number, 'odd'> {
  return count % 2 === 0 ? ok(count / 2) : err('odd')
}

describe('Result', () => {
  it('carries a value when it succeeded', () => {
    expect(ok(3)).toEqual({ ok: true, value: 3 })
  })

  it('carries an error when it failed', () => {
    expect(err('missing')).toEqual({ ok: false, error: 'missing' })
  })

  it('narrows to the value on the ok branch', () => {
    const halved = halve(4)
    expect(halved.ok && halved.value).toBe(2)
  })

  it('narrows to the error on the failed branch', () => {
    const halved = halve(3)
    expect(!halved.ok && halved.error).toBe('odd')
  })

  it('types the two branches apart', () => {
    expectTypeOf(ok(1)).toEqualTypeOf<Result<number, never>>()
    expectTypeOf(err('odd' as const)).toEqualTypeOf<Result<never, 'odd'>>()
  })
})
