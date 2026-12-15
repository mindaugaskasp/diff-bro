import { describe, expect, it } from 'vitest'
import SharingSendFailedDialog from '../../../../src/App/RendererProcess/Sharing/SharingSendFailedDialog.vue'
import { useShareStore } from '../../../../src/App/RendererProcess/Sharing/useShareStore'
import { mountComponent } from '../../../Shared/Ui/mountComponent'

describe('SharingSendFailedDialog', () => {
  it('closes the app’s send failure', async () => {
    const mounted = mountComponent(SharingSendFailedDialog, {})
    const share = useShareStore()
    share.sendFailure = {
      names: ['Ana'],
      fingerprints: ['AB12-CD34'],
      isSnippet: false,
      draft: null,
      entryId: 'diff-1'
    }
    await mounted.settle()
    mounted.find('.btn-ghost').click()
    expect(share.sendFailure).toBeNull()
  })
})
