import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useDiffStore } from '../../../../src/App/RendererProcess/Comparison/useDiffStore'
import { useSaveDiffSubmit } from '../../../../src/App/RendererProcess/Vault/useSaveDiffSubmit'
import { useShareStore } from '../../../../src/App/RendererProcess/Sharing/useShareStore'
import { useSnippetStore } from '../../../../src/App/RendererProcess/Snippets/useSnippetStore'
import { useTabsStore } from '../../../../src/App/RendererProcess/Tabs/useTabsStore'
import { useVaultStore } from '../../../../src/App/RendererProcess/Vault/useVaultStore'

const FORM = { name: 'release', ttlHours: 24, tags: ['work'], colors: { work: '#123456' } }
const PENDING = { replaceAfterSave: [], pickAfterSave: { side: 'left' } }

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
})

type SavedDiff = ReturnType<ReturnType<typeof useVaultStore>['ownActive']>[number]

const keptDiff = (id: string, from: string | null): SavedDiff => ({
  id,
  name: 'kept',
  createdAt: 1,
  expiresAt: null,
  from,
  order: 0,
  format: null,
  favorite: false,
  tags: [],
  sharedTo: [],
  iv: '',
  data: ''
})

function openTabOf(entryId: string | null): void {
  const tabs = useTabsStore()
  tabs.init()
  const tab = tabs.activeTab
  if (tab) tab.entryId = entryId
}

describe('the save dialog, cancelled', () => {
  it('closes, stops a share, and drops what was to follow the save', () => {
    const comparison = useDiffStore()
    Object.assign(comparison, { showSaveDialog: true, ...PENDING })
    useShareStore().isSavingToShare = true
    useSaveDiffSubmit().cancel()
    expect([
      comparison.showSaveDialog,
      useShareStore().isSavingToShare,
      comparison.replaceAfterSave,
      comparison.pickAfterSave
    ]).toEqual([false, false, null, null])
  })
})

describe('the save dialog, submitted to share', () => {
  it('keeps the tags, saves nothing and hands the draft to the recipient picker', async () => {
    const share = useShareStore()
    share.isSavingToShare = true
    const begin = vi.spyOn(share, 'beginDraft')
    const register = vi.spyOn(useSnippetStore(), 'registerTags')
    const save = vi.spyOn(useVaultStore(), 'save')
    await useSaveDiffSubmit().submit(FORM)
    expect(register).toHaveBeenCalledWith(['work'], { work: '#123456' })
    expect(begin.mock.calls[0]?.[0]).toMatchObject({
      name: 'release',
      ttlHours: 24,
      tags: ['work']
    })
    expect([save.mock.calls.length, share.isSavingToShare, useDiffStore().showSaveDialog]).toEqual([
      0,
      false,
      false
    ])
  })
})

describe('the save dialog, submitted as a new diff', () => {
  it('links the tab to the saved diff, names it, and finishes the save', async () => {
    openTabOf(null)
    const comparison = useDiffStore()
    comparison.mode = 'paste'
    vi.spyOn(useVaultStore(), 'save').mockResolvedValue('d1')
    const finish = vi.spyOn(comparison, 'finishSave').mockResolvedValue()
    await useSaveDiffSubmit().submit({ ...FORM, tags: [] })
    const tab = useTabsStore().activeTab
    expect([tab?.entryId, tab?.customTitle, finish.mock.calls[0]]).toEqual([
      'd1',
      'release',
      [true, 24]
    ])
  })

  it('finishes the save with no tab to link', async () => {
    vi.spyOn(useVaultStore(), 'save').mockResolvedValue('d1')
    const finish = vi.spyOn(useDiffStore(), 'finishSave').mockResolvedValue()
    await useSaveDiffSubmit().submit({ ...FORM, ttlHours: null })
    expect(finish).toHaveBeenCalledWith(false, null)
  })

  it('says the key is locked, and drops what was to follow, when nothing was saved', async () => {
    const comparison = useDiffStore()
    Object.assign(comparison, PENDING)
    vi.spyOn(useVaultStore(), 'save').mockResolvedValue(null)
    const notice = vi.spyOn(comparison, 'showNotice')
    await useSaveDiffSubmit().submit(FORM)
    expect([comparison.replaceAfterSave, comparison.pickAfterSave]).toEqual([null, null])
    expect(notice.mock.calls[0]?.[0]).toMatch(/keychain/)
  })
})

describe('the save dialog, on a tab of a diff already saved', () => {
  it('rewrites that diff rather than saving a second one', async () => {
    useVaultStore().entries = [keptDiff('d1', null)]
    openTabOf('d1')
    const update = vi.spyOn(useVaultStore(), 'update').mockResolvedValue('d1')
    vi.spyOn(useDiffStore(), 'finishSave').mockResolvedValue()
    await useSaveDiffSubmit().submit(FORM)
    expect(update.mock.calls[0]?.[0]).toBe('d1')
  })
})

describe("the save dialog's labels", () => {
  it('read save for a new diff', () => {
    const { title, submitLabel } = useSaveDiffSubmit()
    expect([title.value, submitLabel.value]).toEqual(['Save diff', 'Save'])
  })

  it('read update for a diff already saved', () => {
    useVaultStore().entries = [keptDiff('d1', null)]
    openTabOf('d1')
    const { title, submitLabel } = useSaveDiffSubmit()
    expect([title.value, submitLabel.value]).toEqual(['Update diff', 'Update'])
  })

  it('read the first step of a share while sharing', () => {
    useShareStore().isSavingToShare = true
    const { title, submitLabel } = useSaveDiffSubmit()
    expect([title.value, submitLabel.value]).toEqual([
      'Share diff — step 1 of 2: save it',
      'Next: choose recipient'
    ])
  })
})
