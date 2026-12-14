import { describe, expect, it } from 'vitest'
import LanNotificationBell from '../../../../src/App/RendererProcess/LAN/LanNotificationBell.vue'
import { useLanStore } from '../../../../src/App/RendererProcess/LAN/useLanStore'
import { mountComponent } from '../../../Shared/Ui/mountComponent'

const OFFER = {
  id: 'offer-1',
  kind: 'diff',
  name: 'config.yaml',
  from: 'Ana',
  fp: 'AB12-CD34',
  receivedAt: 0,
  expiresAt: Date.now() + 60_000
}

describe('LanNotificationBell', () => {
  it('rings for what waits in the app’s LAN store', async () => {
    const mounted = mountComponent(LanNotificationBell, {})
    useLanStore().offers = [OFFER]
    await mounted.settle()
    expect(mounted.find('[data-testid="lan-bell"] .badge').textContent).toBe('1')
  })
})
