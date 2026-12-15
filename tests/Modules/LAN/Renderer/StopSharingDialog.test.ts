import { describe, expect, it } from 'vitest'
import StopSharingDialog from '../../../../src/Modules/LAN/Renderer/StopSharingDialog.vue'
import { mountComponent } from '../../../Shared/Ui/mountComponent'
import { ANA_FP, BEN_FP, askedNames, lanWorld, offerOf } from './lanStoreFake'

const ANA = { fp: ANA_FP, name: 'Ana' }

describe('StopSharingDialog', () => {
  it('counts only what that person sent among what waits', () => {
    const { store, pinia } = lanWorld()
    store.offers = [offerOf(), offerOf({ id: 'offer-2' }), offerOf({ id: 'offer-3', fp: BEN_FP })]
    const mounted = mountComponent(StopSharingDialog, { store, person: ANA }, { pinia })
    expect(mounted.find('.dialog h3').textContent).toBe('Stop sharing with Ana?')
    expect(mounted.find('p.body').textContent).toContain('Their 2 waiting items are deleted.')
  })

  it.each([
    ['Cancel', '.btn-ghost'],
    ['the close button', '.dialog-close']
  ])('keeps sharing on %s', (_name, selector) => {
    const { main, store, pinia } = lanWorld()
    store.confirmStop = ANA
    const mounted = mountComponent(StopSharingDialog, { store, person: ANA }, { pinia })
    mounted.find(selector).click()
    expect(store.confirmStop).toBeNull()
    expect(main.asked).toEqual([])
  })

  it('stops sharing with that person on confirm', async () => {
    const { main, store, pinia } = lanWorld()
    const mounted = mountComponent(StopSharingDialog, { store, person: ANA }, { pinia })
    mounted.find('.btn-destructive').click()
    await mounted.settle()
    expect(main.asked[0]).toEqual(['lan:stopSharing', { fingerprint: ANA_FP }])
    expect(askedNames(main)).toContain('lan:items')
  })
})
