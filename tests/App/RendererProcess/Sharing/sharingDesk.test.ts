import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { sharingDesk } from '../../../../src/App/RendererProcess/Sharing/sharingDesk'
import { useTabsStore } from '../../../../src/App/RendererProcess/Tabs/useTabsStore'
import { useVaultStore } from '../../../../src/App/RendererProcess/Vault/useVaultStore'
import { recordingApi } from '../recordingApi'

const PASTED = { mode: 'paste', pasteLeft: 'one', pasteRight: 'two' }

beforeEach(() => {
  setActivePinia(createPinia())
  recordingApi({})
})

describe('sharingDesk', () => {
  it('opens a diff that arrived as the saved entry it is, under its name', () => {
    Object.assign(useVaultStore(), { entries: [{ id: 'in-1', name: 'Shared work', from: 'Ana' }] })
    sharingDesk.restore(PASTED, 'in-1')
    const tab = useTabsStore().activeTab
    expect([tab?.entryId, tab?.diffSaved, tab?.customTitle]).toEqual(['in-1', true, 'Shared work'])
  })

  it('opens one the vault no longer lists, without a name', () => {
    sharingDesk.restore(PASTED, 'gone')
    expect(useTabsStore().activeTab?.entryId).toBe('gone')
  })
})
