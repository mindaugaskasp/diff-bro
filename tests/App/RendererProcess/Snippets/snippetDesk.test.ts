import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { snippetDesk } from '../../../../src/App/RendererProcess/Snippets/snippetDesk'
import { useVaultStore } from '../../../../src/App/RendererProcess/Vault/useVaultStore'
import { useUiStore } from '../../../../src/App/RendererProcess/Window/useUiStore'
import { t } from '../../../../src/Shared/Ui/Locale/t'
import { recordingApi } from '../recordingApi'

const SEAL_REPLY = async (): Promise<object> =>
  Promise.resolve({ ok: true, value: { iv: 'iv', data: 'sealed' } })
const TRUSTED = [{ fingerprint: 'fp-1', label: 'Ada' }]

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
})

async function savedDiffs(): Promise<ReturnType<typeof useVaultStore>> {
  recordingApi({ sealText: SEAL_REPLY })
  const vault = useVaultStore()
  await vault.save('one', null, {}, ['work'])
  await vault.save('two', null, {}, ['work', 'home'])
  await vault.save('three', null, {}, ['home'])
  return vault
}

describe('snippetDesk.savedDiffs', () => {
  it('counts the saved diffs a tag is on', async () => {
    await savedDiffs()
    expect(snippetDesk.savedDiffs.countTagged('work')).toBe(2)
  })

  it('deletes the saved diffs a tag is on', async () => {
    const vault = await savedDiffs()
    snippetDesk.savedDiffs.removeTagged('work')
    expect(vault.entries.map((diff) => diff.name)).toEqual(['three'])
  })

  it('takes a tag off every saved diff', async () => {
    const vault = await savedDiffs()
    snippetDesk.savedDiffs.dropTag('home')
    expect(vault.entries.map((diff) => diff.tags)).toEqual([['work'], ['work'], []])
  })
})

describe('snippetDesk', () => {
  it('asks main for a text file and for the trusted keys', async () => {
    const api = recordingApi({
      trustedKeys: async () => Promise.resolve({ ok: true, value: TRUSTED })
    })
    await snippetDesk.pickTextFile()
    await expect(snippetDesk.trustedKeys()).resolves.toEqual(TRUSTED)
    expect(api.calls.map((call) => [call.channel, call.given[0]])).toEqual([
      ['openFile', 'snippets'],
      ['trustedKeys', {}]
    ])
  })

  it('knows no trusted key when main cannot list them', async () => {
    recordingApi()
    await expect(snippetDesk.trustedKeys()).resolves.toEqual([])
  })

  it('says an import failed where the refusal has no words of its own', () => {
    expect(snippetDesk.refusalText('no-such-code')).toBe(t('shareErrors.importFailed'))
  })

  it('shows a new snippet in its own panel, and forgets a tag in the sidebar', () => {
    const rows = useUiStore()
    rows.sidebarTags = ['work', 'home']
    snippetDesk.markNewRow('snippet-1')
    snippetDesk.forgetSidebarTag('work')
    expect([rows.lastCreatedRowId, rows.sidebarTags]).toEqual(['snippet-1', ['home']])
  })
})

describe('snippetDesk, over a library that could not be read', () => {
  it('says it cannot be read while what is stored does not parse, and shows the notice in the sidebar', () => {
    expect(snippetDesk.isLibraryUnreadable?.()).toBe(false)
    localStorage.setItem('diffbro.snippets', '{ not json')
    expect(snippetDesk.isLibraryUnreadable?.()).toBe(true)
    snippetDesk.notify?.('cannot read it')
    expect(useUiStore().sidebarNotice).toBe('cannot read it')
  })
})
