import { describe, expect, it } from 'vitest'
import { composePreload } from '../../../../src/App/WindowApi/composePreload'
import { type LegacyMailApi, legacyMailApi } from '../../../../src/App/WindowApi/Mail/legacyMailApi'

type Sent = [name: string, request: unknown]

function apiAnswering(answer: unknown): { api: LegacyMailApi; sent: Sent[] } {
  const sent: Sent[] = []
  const modules = composePreload((name, request) => {
    sent.push([name, request])
    return Promise.resolve(answer)
  })
  return { api: legacyMailApi(modules), sent }
}

describe('legacyMailApi', () => {
  it("sends the reveal preference under the channel's name for it, and a label only when it is text", async () => {
    const { api, sent } = apiAnswering({ ok: true, value: { kind: 'cancelled' } })
    await api.emailKey({ label: 'Work', reveal: true })
    await api.emailKey()
    expect(sent).toEqual([
      ['mail:keyHandoff', { label: 'Work', shouldReveal: true }],
      ['mail:keyHandoff', { label: undefined, shouldReveal: undefined }]
    ])
  })

  it('answers an opened draft, a cancel and a refusal in the shapes the legacy renderer reads', async () => {
    const opened = { kind: 'opened', path: '/p', name: 'n', isCopied: true, to: '' }
    await expect(apiAnswering({ ok: true, value: opened }).api.emailKey()).resolves.toEqual({
      ok: true,
      path: '/p',
      name: 'n',
      copied: true,
      to: ''
    })
    await expect(
      apiAnswering({ ok: true, value: { kind: 'cancelled', path: '/p' } }).api.emailKey()
    ).resolves.toEqual({ canceled: true, path: '/p' })
    await expect(
      apiAnswering({
        ok: false,
        error: { code: 'no-mail-app', path: '/p', isCopied: false }
      }).api.emailKey()
    ).resolves.toEqual({ error: 'no-mail-app', path: '/p', copied: false })
    await expect(
      apiAnswering({ ok: false, error: { code: 'identity-unavailable' } }).api.emailKey()
    ).resolves.toEqual({ error: 'identity-unavailable' })
  })
})
