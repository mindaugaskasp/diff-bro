import { describe, expect, it } from 'vitest'
import LanPairingDialogs from '../../../../src/App/RendererProcess/LAN/LanPairingDialogs.vue'
import { mountComponent } from '../../../Shared/Ui/mountComponent'
import { lanMain } from './lanApi'

describe('LanPairingDialogs', () => {
  it('shows the code main pairs with, and copies it through main', async () => {
    const copied: string[] = []
    const main = lanMain([], {
      copyText: (text) => {
        copied.push(text)
        return Promise.resolve({ ok: true })
      }
    })
    const mounted = mountComponent(LanPairingDialogs, {}, { api: main.api })
    await mounted.settle()
    main.pair({
      role: 'holder',
      stage: 'show-code',
      fp: 'AB12-CD34',
      name: 'Ana',
      code: '123456',
      expiresAt: Date.now() + 60_000
    })
    await mounted.settle()
    mounted.find('[data-testid="lan-code"]').click()
    await mounted.settle()
    expect(copied).toEqual(['123456'])
  })
})
