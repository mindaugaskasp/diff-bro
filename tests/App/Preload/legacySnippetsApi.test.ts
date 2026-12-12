import { describe, expect, it } from 'vitest'
import { composePreload } from '../../../src/App/Preload/composePreload'
import {
  type LegacySnippetsApi,
  legacySnippetsApi
} from '../../../src/App/Preload/legacySnippetsApi'

type Sent = [name: string, request: unknown]

function apiAnswering(answer: unknown): { api: LegacySnippetsApi; sent: Sent[] } {
  const sent: Sent[] = []
  const modules = composePreload((name, request) => {
    sent.push([name, request])
    return Promise.resolve(answer)
  })
  return { api: legacySnippetsApi(modules), sent }
}

describe('legacySnippetsApi', () => {
  it('sends what the legacy store passes by position, by name', async () => {
    const { api, sent } = apiAnswering({ ok: false, error: 'cancelled' })
    await api.exportSnippets({ snippets: [] }, 'pw', 'ops')
    await api.importSnippets('pw')
    expect(sent).toEqual([
      ['snippets:export', { bundle: { snippets: [] }, passphrase: 'pw', defaultName: 'ops' }],
      ['snippets:import', { passphrase: 'pw' }]
    ])
  })

  it('answers a written file, an opened bundle, a cancel and a refusal in the legacy shapes', async () => {
    const written = apiAnswering({ ok: true, value: { path: '/p' } }).api
    await expect(written.exportSnippets({}, 'pw')).resolves.toEqual({ ok: true, path: '/p' })
    const opened = apiAnswering({ ok: true, value: { bundle: { snippets: [] }, signer: null } }).api
    await expect(opened.importSnippets('pw')).resolves.toEqual({
      ok: true,
      bundle: { snippets: [] },
      signer: null
    })
    const closed = apiAnswering({ ok: false, error: 'cancelled' }).api
    await expect(closed.importSnippets('pw')).resolves.toEqual({ canceled: true })
    const refused = apiAnswering({ ok: false, error: 'wrong-passphrase' }).api
    await expect(refused.importSnippets('pw')).resolves.toEqual({ error: 'wrong-passphrase' })
  })
})
