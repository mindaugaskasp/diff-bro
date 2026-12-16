import { describe, expect, it } from 'vitest'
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
})
