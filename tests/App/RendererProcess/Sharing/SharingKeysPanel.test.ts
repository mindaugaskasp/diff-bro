import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { useUiStore } from '../../../../src/App/RendererProcess/Window/useUiStore'
import SharingKeysPanel from '../../../../src/App/RendererProcess/Sharing/SharingKeysPanel.vue'
import { mountComponent } from '../../../Shared/Ui/mountComponent'
import { OWN_FINGERPRINT, sharingApi } from './sharingApi'
import { groupedFingerprint } from '../../../../src/Modules/Sharing/Domain/PublicKey/groupedFingerprint'

const ANA = { fingerprint: 'AB12-CD34', label: 'Ana', email: null }
const BORIS = { fingerprint: 'EF56-AB78', label: 'Boris', email: null }

describe('SharingKeysPanel', () => {
  it('shows this machine’s key and the trusted keys main lists', async () => {
    const mounted = mountComponent(SharingKeysPanel, {}, { api: sharingApi([ANA, BORIS]) })
    await mounted.settle()
    expect(mounted.find('.key-fp').textContent).toBe(groupedFingerprint(OWN_FINGERPRINT))
    expect(mounted.root.textContent).toContain('Ana')
    expect(mounted.root.textContent).toContain('Boris')
  })

  it('narrows the trusted keys to the search it is given', async () => {
    const mounted = mountComponent(
      SharingKeysPanel,
      { search: 'bo' },
      { api: sharingApi([ANA, BORIS]) }
    )
    await mounted.settle()
    expect(mounted.root.textContent).toContain('Boris')
    expect(mounted.root.textContent).not.toContain('Ana')
  })

  it('clears the sidebar search when it matched no key', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    useUiStore().sidebarQuery = 'zzzz'
    const mounted = mountComponent(
      SharingKeysPanel,
      { search: 'zzzz' },
      { api: sharingApi([ANA, BORIS]), pinia }
    )
    await mounted.settle()
    mounted.find('.no-matches button').click()
    expect(useUiStore().sidebarQuery).toBe('')
  })

  it('copies a trusted key’s fingerprint through main, from the row’s menu', async () => {
    const copied: string[] = []
    const api = {
      ...sharingApi([ANA, BORIS]),
      copyText: (text: string): Promise<{ ok: boolean }> => {
        copied.push(text)
        return Promise.resolve({ ok: true })
      }
    }
    const mounted = mountComponent(SharingKeysPanel, {}, { api })
    await mounted.settle()
    const pressed = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 9 })
    mounted.findAll('li.key')[1]?.dispatchEvent(pressed)
    await nextTick()
    document.body.querySelector<HTMLElement>('.rcm [data-action="copy"]')?.click()
    await mounted.settle()
    expect(copied).toEqual([BORIS.fingerprint])
  })
})
