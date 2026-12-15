import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { sharingVault } from '../../../../src/App/RendererProcess/Sharing/sharingVault'
import { useVaultStore } from '../../../../src/App/RendererProcess/Vault/useVaultStore'

const FPS = ['fp-1']

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('sharingVault sealing', () => {
  it('reads a written share, with or without a local copy', async () => {
    const vault = useVaultStore()
    vi.spyOn(vault, 'share').mockResolvedValue({ ok: true, to: 'Ada', path: '/a.diffbro' })
    vi.spyOn(vault, 'shareDraft').mockResolvedValue({ ok: true, localCopy: false })
    await expect(sharingVault.share('diff-1', FPS)).resolves.toEqual({
      kind: 'written',
      to: 'Ada',
      path: '/a.diffbro',
      hasLocalCopy: true
    })
    await expect(sharingVault.shareDraft({}, FPS)).resolves.toEqual({
      kind: 'written',
      to: '',
      path: '',
      hasLocalCopy: false
    })
  })

  it('reads a refusal by its code, and a closed dialog as closed', async () => {
    const vault = useVaultStore()
    const share = vi.spyOn(vault, 'share').mockResolvedValue({ error: 'no-recipients' })
    await expect(sharingVault.share(null, FPS)).resolves.toEqual({
      kind: 'refused',
      code: 'no-recipients'
    })
    share.mockResolvedValue({ canceled: true })
    await expect(sharingVault.share('diff-1', FPS)).resolves.toEqual({ kind: 'closed' })
    expect(share.mock.calls.map(([id]) => id)).toEqual(['', 'diff-1'])
  })
})

describe('sharingVault arrivals', () => {
  it('reads what arrived, who sent it and what it is called', async () => {
    const vault = useVaultStore()
    const arrived = { ok: true, id: 'diff-2', entry: { name: 'From Ada' }, from: 'Ada' }
    vi.spyOn(vault, 'importShared').mockResolvedValue(arrived)
    vi.spyOn(vault, 'importSharedFromPath').mockResolvedValue({ ok: true })
    await expect(sharingVault.importShared()).resolves.toEqual({
      kind: 'arrived',
      id: 'diff-2',
      name: 'From Ada',
      from: 'Ada'
    })
    await expect(sharingVault.importSharedFrom('/b.diffbro')).resolves.toEqual({
      kind: 'arrived',
      id: null,
      name: '',
      from: ''
    })
  })

  it('reads a refused arrival by its code, and a closed dialog as closed', async () => {
    const vault = useVaultStore()
    const imported = vi.spyOn(vault, 'importShared').mockResolvedValue({ error: 'expired' })
    await expect(sharingVault.importShared()).resolves.toEqual({ kind: 'refused', code: 'expired' })
    imported.mockResolvedValue({ canceled: true })
    await expect(sharingVault.importShared()).resolves.toEqual({ kind: 'closed' })
  })
})

describe('sharingVault drafts', () => {
  it('hands the vault a draft in its own shape', () => {
    const vault = useVaultStore()
    const drafted = vi.spyOn(vault, 'draftEntry').mockReturnValue({})
    sharingVault.draftEntry({
      name: 'diff',
      ttlHours: 24,
      snapshot: { mode: 'paste' },
      tags: ['a', 7]
    })
    sharingVault.draftEntry({ name: 7, ttlHours: 'soon', tags: 'a' })
    expect(drafted.mock.calls.map(([draft]) => draft)).toEqual([
      { name: 'diff', ttlHours: 24, snapshot: { mode: 'paste' }, tags: ['a'] },
      { name: '', ttlHours: null, snapshot: undefined, tags: undefined }
    ])
  })
})
