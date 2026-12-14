import { describe, expect, it } from 'vitest'
import SharingRotateKeyDialog from '../../../../src/App/RendererProcess/Sharing/SharingRotateKeyDialog.vue'
import { useShareStore } from '../../../../src/App/RendererProcess/Sharing/useShareStore'
import { mountComponent } from '../../../Shared/Ui/mountComponent'
import { sharingApi } from './sharingApi'

describe('SharingRotateKeyDialog', () => {
  it('counts the retired keys main holds and closes the app’s rotate dialog', async () => {
    const mounted = mountComponent(SharingRotateKeyDialog, {}, { api: sharingApi() })
    const share = useShareStore()
    share.isRotateOpen = true
    await mounted.settle()
    expect(mounted.findAll('.retired')).toHaveLength(1)
    mounted.find('.btn-ghost').click()
    expect(share.isRotateOpen).toBe(false)
  })
})
