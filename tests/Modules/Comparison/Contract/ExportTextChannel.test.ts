import { describe, expect, it } from 'vitest'
import { exportTextChannel } from '../../../../src/Modules/Comparison/Contract/ExportTextChannel'

const MEBI = 1024 * 1024
const { request } = exportTextChannel

describe('diff:exportFile', () => {
  it('takes text up to what one request may carry', () => {
    const asked = { text: 'x'.repeat(256 * MEBI), name: 'n', format: 'html' }
    expect(request.safeParse(asked).success).toBe(true)
  })

  it('refuses text past that, before any dialog', () => {
    const asked = { text: 'x'.repeat(256 * MEBI + 1), name: 'n', format: 'html' }
    expect(request.safeParse(asked).success).toBe(false)
  })

  it('refuses a name or a format longer than any the app writes', () => {
    expect(request.safeParse({ text: '', name: 'n'.repeat(1025), format: 'html' }).success).toBe(
      false
    )
    expect(request.safeParse({ text: '', name: 'n', format: 'f'.repeat(65) }).success).toBe(false)
  })

  it('leaves what is no text to the service, which answers bad-args', () => {
    expect(request.safeParse({ text: 7, name: null }).success).toBe(true)
    expect(request.safeParse({}).success).toBe(true)
  })
})
