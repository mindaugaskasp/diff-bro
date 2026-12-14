import { describe, expect, it } from 'vitest'
import SharingTrustedKeysDialog from '../../../../src/App/RendererProcess/Sharing/SharingTrustedKeysDialog.vue'
import { useShareStore } from '../../../../src/App/RendererProcess/Sharing/useShareStore'
import { mountComponent } from '../../../Shared/Ui/mountComponent'
import { sharingApi } from './sharingApi'

const ANA = { fingerprint: 'AB12-CD34', label: 'Ana', email: null }

describe('SharingTrustedKeysDialog', () => {
  it('lists the app’s trusted keys and closes the app’s list', async () => {
    const mounted = mountComponent(SharingTrustedKeysDialog, {}, { api: sharingApi([ANA]) })
    const share = useShareStore()

    share.isTrustedOpen = true
    await mounted.settle()
    expect(mounted.root.textContent).toContain('Ana')
    mounted.find('.btn-ghost').click()
    expect(share.isTrustedOpen).toBe(false)
  })
})
