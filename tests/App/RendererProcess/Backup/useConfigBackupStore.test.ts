import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useConfigBackupStore } from '../../../../src/App/RendererProcess/Backup/useConfigBackupStore'
import { useSnippetStore } from '../../../../src/App/RendererProcess/Snippets/useSnippetStore'
import { useVaultStore } from '../../../../src/App/RendererProcess/Vault/useVaultStore'
import { recordingApi } from '../recordingApi'

const answering = (answer: unknown) => async (): Promise<unknown> => Promise.resolve(answer)
const KEPT = '{"mode":"paste"}'
const SEALING = {
  sealText: answering({ ok: true, value: { iv: 'iv', data: 'sealed' } }),
  openText: answering({ ok: true, value: KEPT })
}

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
})

async function backedUp(): Promise<unknown> {
  const api = recordingApi({
    ...SEALING,
    backupConfig: answering({ ok: true, value: { path: '/b' } })
  })
  await useSnippetStore().create({ name: 'Note', content: KEPT, language: 'json' })
  await useVaultStore().save('Diff', null, { mode: 'paste' })
  await useConfigBackupStore().run('long enough phrase')
  const request: unknown = api.callsTo('backupConfig')[0]?.[0]
  return Reflect.get(Object(request), 'bundle')
}

describe('useConfigBackupStore', () => {
  it('restores the snippets and the saved diffs a backup holds', async () => {
    const bundle = await backedUp()
    setActivePinia(createPinia())
    recordingApi({ ...SEALING, restoreConfig: answering({ ok: true, value: bundle }) })
    await useConfigBackupStore().restore('long enough phrase')
    expect(useSnippetStore().entries.map((entry) => entry.name)).toEqual(['Note'])
    expect(useVaultStore().entries.map((diff) => diff.name)).toEqual(['Diff'])
  })

  it('restores no library the backup does not hold', async () => {
    recordingApi({ ...SEALING, restoreConfig: answering({ ok: true, value: {} }) })
    await useConfigBackupStore().restore('long enough phrase')
    expect([useSnippetStore().entries, useVaultStore().entries]).toEqual([[], []])
  })
})
