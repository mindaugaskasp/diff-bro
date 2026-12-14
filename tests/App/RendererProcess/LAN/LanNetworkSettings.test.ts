import { describe, expect, it } from 'vitest'
import LanNetworkSettings from '../../../../src/App/RendererProcess/LAN/LanNetworkSettings.vue'
import { useLanStore } from '../../../../src/App/RendererProcess/LAN/useLanStore'
import { mountComponent } from '../../../Shared/Ui/mountComponent'
import { lanMain } from './lanApi'

describe('LanNetworkSettings', () => {
  it('shows the name main shares this machine under', async () => {
    const mounted = mountComponent(LanNetworkSettings, {}, { api: lanMain().api })
    await mounted.settle()
    expect(useLanStore().name).toBe('Studio Mac')
    expect(mounted.find('.name-row input', HTMLInputElement).value).toBe('Studio Mac')
  })
})
