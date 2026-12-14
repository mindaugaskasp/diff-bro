import { describe, expect, it } from 'vitest'
import SharingRemoveTrustedKeyDialog from '../../../../src/App/RendererProcess/Sharing/SharingRemoveTrustedKeyDialog.vue'
import { useShareStore } from '../../../../src/App/RendererProcess/Sharing/useShareStore'
import { useVaultStore } from '../../../../src/App/RendererProcess/Vault/useVaultStore'
import type { SavedDiff } from '../../../../src/Modules/Vault/Domain/SavedDiff'
import { mountComponent } from '../../../Shared/Ui/mountComponent'

const HOUR = 3_600_000
const FINGERPRINT = 'AB12-CD34'

function sentDiff(name: string, sentAt: number): SavedDiff {
  return {
    id: `id-${name}`,
    name,
    createdAt: sentAt,
    expiresAt: null,
    from: null,
    order: 0,
    format: null,
    favorite: false,
    tags: [],
    sharedTo: [{ fp: FINGERPRINT, at: sentAt }],
    iv: '',
    data: ''
  }
}

function mountDialog(entries: SavedDiff[]): ReturnType<typeof mountComponent> {
  const mounted = mountComponent(SharingRemoveTrustedKeyDialog, {})
  useVaultStore().entries = entries
  useShareStore().pendingRemoval = { fingerprint: FINGERPRINT, label: 'Ana', email: null }
  return mounted
}

describe('SharingRemoveTrustedKeyDialog', () => {
  it('lists what was sealed for the key, newest first, with its age', async () => {
    const mounted = mountDialog([
      sentDiff('older', Date.now() - 3 * HOUR),
      sentDiff('newer', Date.now() - HOUR)
    ])
    await mounted.settle()
    const names = mounted.findAll('.sent-name').map((name) => name.textContent)
    expect(names).toEqual(['newer', 'older'])
    expect(mounted.find('.sent-when').textContent).toBe('1h')
  })

  it('lists nothing for a key nothing was sealed for', async () => {
    const mounted = mountDialog([])
    await mounted.settle()
    expect(mounted.findAll('.sent')).toEqual([])
  })

  it('lists nothing once the removal is let go', async () => {
    const mounted = mountDialog([sentDiff('kept', Date.now())])
    useShareStore().pendingRemoval = null
    await mounted.settle()
    expect(mounted.findAll('.sent-name')).toEqual([])
  })
})
