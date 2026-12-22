import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import { useTabsStore } from '../../../../src/App/RendererProcess/Tabs/useTabsStore'
import { countdownClock } from '../../../../src/App/RendererProcess/Vault/countdownClock'
import ReceivedSender from '../../../../src/App/RendererProcess/Vault/ReceivedSender.vue'
import { useVaultStore } from '../../../../src/App/RendererProcess/Vault/useVaultStore'
import type { SavedDiff } from '../../../../src/Modules/Vault/Domain/SavedDiff'
import { type Mounted, type PropsOf, mountComponent } from '../../../Shared/Ui/mountComponent'
import { savedDiffOf } from './savedDiffOf'

type Shown = Mounted<PropsOf<typeof ReceivedSender>>

const HOUR = 3_600_000

function mountOver(changes: Partial<SavedDiff>, openId: string | null = 'd1'): Shown {
  const pinia = createPinia()
  setActivePinia(pinia)
  useVaultStore().entries = [savedDiffOf('d1', changes)]
  if (openId !== null)
    useTabsStore().open(undefined, { diffSaved: true, entryId: openId, name: 'd1' })
  return mountComponent(ReceivedSender, {}, { pinia })
}

const textOf = (mounted: Shown): string =>
  [...mounted.find('.received-sender').children]
    .map((part) => part.textContent.trim())
    .filter((text) => text !== '')
    .join(' ')

describe('ReceivedSender', () => {
  it('names the sender, the verified signature and the time left, as the row does', async () => {
    const expiresAt = Date.now() + 24 * HOUR
    const mounted = mountOver({ from: 'Ana', expiresAt })
    countdownClock.value = expiresAt - (21 * HOUR + 90_000)
    await mounted.settle()
    expect(textOf(mounted)).toBe('from Ana · 21h left')
    expect(mounted.find('.trust-mark').dataset['tip']).toBe(
      'Verified — the signature matched a key you trust'
    )
    expect(mounted.findAll('.state-chip')).toEqual([])
  })

  it('counts down with the vault clock, loud in the last stretch', async () => {
    const expiresAt = Date.now() + HOUR
    const mounted = mountOver({ from: 'Ana', expiresAt })
    countdownClock.value = expiresAt - 5 * 60_000
    await mounted.settle()
    expect(mounted.find('.state-chip').className).toBe('state-chip soon')
    expect(textOf(mounted)).toBe('from Ana 5m left')
    countdownClock.value = expiresAt
    await mounted.settle()
    expect(mounted.find('.state-chip').className).toBe('state-chip expired')
  })

  it('names only the sender of a received diff that is kept', () => {
    expect(textOf(mountOver({ from: 'Ana' }))).toBe('from Ana')
  })

  it.each([
    ['a diff of your own', { expiresAt: Date.now() + HOUR }, 'd1'],
    ['a tab that is no saved diff', { from: 'Ana' }, null],
    ['a saved diff the vault no longer holds', { from: 'Ana' }, 'gone']
  ])('draws nothing over %s', (_case, changes, openId) => {
    expect(mountOver(changes, openId).findAll('.received-sender')).toEqual([])
  })
})
