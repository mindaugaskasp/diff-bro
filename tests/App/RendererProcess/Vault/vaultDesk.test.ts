import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useVaultStore } from '../../../../src/App/RendererProcess/Vault/useVaultStore'
import { vaultDesk } from '../../../../src/App/RendererProcess/Vault/vaultDesk'
import { useUiStore } from '../../../../src/App/RendererProcess/Window/useUiStore'
import { t } from '../../../../src/Shared/Ui/Locale/t'
import { type RecordingApi, recordingApi } from '../recordingApi'

const DAMAGED = '{ "entries": [ { "id": "d1", "name": "Release'
const SEAL_REPLY = async (): Promise<object> =>
  Promise.resolve({ ok: true, value: { iv: 'iv', data: 'sealed' } })
const PAYLOAD = { left: 'a', right: 'b' }

let stored: string | null = null

beforeEach(() => {
  setActivePinia(createPinia())
  stored = null
})

const fileStore = (): RecordingApi =>
  recordingApi({
    sealText: SEAL_REPLY,
    storeLoad: (name: string) => (name === 'vault' ? stored : null),
    storeSave: (): void => undefined
  })

const vaultWrites = (api: RecordingApi): unknown[] =>
  api.callsTo('storeSave').filter(([name]) => name === 'vault')

describe('a vault file that does not parse', () => {
  it('is never written over when a diff is saved, and the sidebar says why', async () => {
    const api = fileStore()
    stored = DAMAGED
    await useVaultStore().save('Written over', null, PAYLOAD, [])
    expect(vaultWrites(api)).toEqual([])
    expect(useUiStore().sidebarNotice).toBe(t('vaultNotices.vaultUnreadable'))
  })

  it('is written to again once what is stored parses', async () => {
    const api = fileStore()
    stored = DAMAGED
    expect(vaultDesk.isVaultUnreadable()).toBe(true)
    stored = '{"entries":[]}'
    await useVaultStore().save('Kept', null, PAYLOAD, [])
    expect(vaultWrites(api)).toHaveLength(1)
  })

  it('is no reason to refuse when nothing is stored yet', async () => {
    const api = fileStore()
    expect(vaultDesk.isVaultUnreadable()).toBe(false)
    await useVaultStore().save('First', null, PAYLOAD, [])
    expect(vaultWrites(api)).toHaveLength(1)
  })
})
