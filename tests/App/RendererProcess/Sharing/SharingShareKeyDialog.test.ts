import { describe, expect, it } from 'vitest'
import SharingShareKeyDialog from '../../../../src/App/RendererProcess/Sharing/SharingShareKeyDialog.vue'
import { useShareStore } from '../../../../src/App/RendererProcess/Sharing/useShareStore'
import { mountComponent } from '../../../Shared/Ui/mountComponent'
import { OWN_FINGERPRINT, sharingApi } from './sharingApi'
import { groupedFingerprint } from '../../../../src/Modules/Sharing/Domain/PublicKey/groupedFingerprint'

describe('SharingShareKeyDialog', () => {
  it('names this machine’s key and closes the app’s key dialog', async () => {
    const mounted = mountComponent(SharingShareKeyDialog, {}, { api: sharingApi() })
    const share = useShareStore()
    share.isKeyDialogOpen = true
    await mounted.settle()
    expect(mounted.find('.fp').textContent).toContain(groupedFingerprint(OWN_FINGERPRINT))
    mounted.find('.dialog-close').click()
    expect(share.isKeyDialogOpen).toBe(false)
  })
})
