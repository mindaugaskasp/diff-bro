import { describe, expect, it } from 'vitest'
import { vaultSharing } from '../../../../src/App/RendererProcess/Vault/vaultSharing'
import { recordingApi } from '../recordingApi'

const answering = (answer: object) => async (): Promise<object> => Promise.resolve(answer)
const ENTRY = { name: 'diff' }

describe('vaultSharing.exportSealed', () => {
  it('hands main the entry and who it is for, and reads where it was written', async () => {
    const api = recordingApi({ exportDiff: answering({ ok: true, value: { path: '/a.diffbro' } }) })
    await expect(vaultSharing.exportSealed(ENTRY, ['fp-1'])).resolves.toEqual({
      ok: true,
      path: '/a.diffbro'
    })
    expect(api.callsTo('exportDiff')).toEqual([[{ entry: ENTRY, fingerprints: ['fp-1'] }]])
  })

  it('reads a closed dialog as closed, and a refusal as its error', async () => {
    recordingApi({ exportDiff: answering({ ok: false, error: 'cancelled' }) })
    await expect(vaultSharing.exportSealed(ENTRY, [])).resolves.toEqual({ canceled: true })
    recordingApi({ exportDiff: answering({ ok: false, error: 'no-recipients' }) })
    await expect(vaultSharing.exportSealed(ENTRY, [])).resolves.toEqual({ error: 'no-recipients' })
  })
})

describe('vaultSharing imports', () => {
  it('reads what arrived', async () => {
    const api = recordingApi({ importDiffAt: answering({ ok: true, value: { id: 'diff-1' } }) })
    await expect(vaultSharing.importSealedFrom('/a.diffbro')).resolves.toEqual({
      ok: true,
      id: 'diff-1'
    })
    expect(api.callsTo('importDiffAt')).toEqual([[{ path: '/a.diffbro' }]])
  })

  it('reads a refusal as its code, beside whoever it names', async () => {
    recordingApi({
      importDiff: answering({ ok: false, error: { code: 'untrusted', from: 'Eve' } })
    })
    await expect(vaultSharing.importSealed()).resolves.toEqual({ error: 'untrusted', from: 'Eve' })
    recordingApi({ importDiff: answering({ ok: false, error: 'expired' }) })
    await expect(vaultSharing.importSealed()).resolves.toEqual({ error: 'expired' })
  })

  it('reads a closed dialog as closed', async () => {
    recordingApi({ importDiff: answering({ ok: false, error: 'cancelled' }) })
    await expect(vaultSharing.importSealed()).resolves.toEqual({ canceled: true })
  })
})
