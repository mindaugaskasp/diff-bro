import { describe, expect, it } from 'vitest'
import { buildMailto } from '../../../../src/Modules/Mail/Application/buildMailto'
import { ok } from '../../../../src/Shared/Kernel/ok'

describe('buildMailto', () => {
  it('writes a subject alone when the message has no body', () => {
    expect(buildMailto({ to: ['ana@example.com'], subject: 'A diff' })).toEqual(
      ok('mailto:ana@example.com?subject=A%20diff')
    )
  })

  it('writes the address alone when the message has neither', () => {
    expect(buildMailto({ to: ['ana@example.com'] })).toEqual(ok('mailto:ana@example.com'))
  })
})
