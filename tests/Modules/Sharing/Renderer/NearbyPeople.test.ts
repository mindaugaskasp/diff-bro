import { describe, expect, it } from 'vitest'
import type { NearbyPeer } from '../../../../src/Modules/Sharing/Renderer/Nearby'
import NearbyPeople from '../../../../src/Modules/Sharing/Renderer/NearbyPeople.vue'
import { mountComponent } from '../../../Shared/Ui/mountComponent'
import { fakeNearby } from './sealingWorld'

const CURRENT: NearbyPeer = { fp: 'fp-cara', name: 'Cara', version: 2 }
const OUTDATED: NearbyPeer = { fp: 'fp-dov', name: 'Dov', version: 1 }

const isOutdated = (peer: NearbyPeer): boolean => peer.version === 1

describe('NearbyPeople', () => {
  it('lists each peer under its heading, the outdated one greyed and marked', () => {
    const nearby = fakeNearby()
    const mounted = mountComponent(NearbyPeople, {
      peers: [CURRENT, OUTDATED],
      nearby,
      isUpdateNeeded: isOutdated
    })
    expect(mounted.find('.nearby-head').textContent).toBe('Nearby')
    const rows = mounted.findAll('.nearby-row')
    expect(rows.map((row) => row.querySelector('.rc-name')?.textContent)).toEqual(['Cara', 'Dov'])
    expect(rows.map((row) => row.classList.contains('off'))).toEqual([false, true])
    expect(rows.map((row) => row.querySelector('.rc-net')?.textContent ?? null)).toEqual([
      null,
      'Needs update'
    ])
  })

  it('adds a current peer, and lets no one add a peer that needs an update', () => {
    const nearby = fakeNearby()
    const mounted = mountComponent(NearbyPeople, {
      peers: [CURRENT, OUTDATED],
      nearby,
      isUpdateNeeded: isOutdated
    })
    const buttons = mounted.findAll('.nearby-row button')
    expect(buttons.map((button) => button.textContent.trim())).toEqual(['Add', 'Add'])
    expect(buttons.map((button) => button.hasAttribute('disabled'))).toEqual([false, true])
    for (const button of buttons) button.click()
    expect(nearby.added).toEqual(['fp-cara'])
  })
})
