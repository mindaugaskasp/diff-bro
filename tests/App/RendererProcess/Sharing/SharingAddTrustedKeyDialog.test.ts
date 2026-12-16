import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import SharingAddTrustedKeyDialog from '../../../../src/App/RendererProcess/Sharing/SharingAddTrustedKeyDialog.vue'
import { useShareStore } from '../../../../src/App/RendererProcess/Sharing/useShareStore'
import { mountComponent } from '../../../Shared/Ui/mountComponent'
import { sharingApi } from './sharingApi'
import { groupedFingerprint } from '../../../../src/Modules/Sharing/Domain/PublicKey/groupedFingerprint'

const OFFERED = {
  key: { format: 'diffbro-key-v2', sign: 'sign', box: 'box' },
  fingerprint: 'AB12-CD34',
  label: 'Ana',
  vouchedBy: null
}

describe('SharingAddTrustedKeyDialog', () => {
  it('offers the app’s pending key and lets it go on cancel', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const share = useShareStore()
    share.pendingKey = OFFERED
    const mounted = mountComponent(SharingAddTrustedKeyDialog, {}, { pinia, api: sharingApi() })
    await mounted.settle()
    expect(mounted.find('.dialog-note code').textContent).toBe(groupedFingerprint('AB12-CD34'))
    mounted.find('.dialog-actions .btn-ghost').click()
    expect(share.pendingKey).toBeNull()
  })
})
