import { describe, expect, it } from 'vitest'
import SharingShareDiffDialog from '../../../../src/App/RendererProcess/Sharing/SharingShareDiffDialog.vue'
import { useShareStore } from '../../../../src/App/RendererProcess/Sharing/useShareStore'
import { mountComponent } from '../../../Shared/Ui/mountComponent'
import { sharingApi } from './sharingApi'

const ANA = { fingerprint: 'AB12-CD34', label: 'Ana', email: null }

describe('SharingShareDiffDialog', () => {
  it('picks from the app’s trusted keys and dismisses the app’s share', async () => {
    const mounted = mountComponent(SharingShareDiffDialog, {}, { api: sharingApi([ANA]) })
    const share = useShareStore()
    share.entryId = 'diff-1'
    await mounted.settle()
    expect(mounted.root.textContent).toContain('Ana')
    mounted.find('.dialog-close').click()
    expect(share.entryId).toBeNull()
  })
})
