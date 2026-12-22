import { describe, expect, it } from 'vitest'
import PairingDialogs from '../../../../src/Modules/LAN/Renderer/PairingDialogs.vue'
import { mountComponent } from '../../../Shared/Ui/mountComponent'
import { ANA_FP, type LanWorld, lanWorld, offerOf } from './lanStoreFake'
import type { PairingShown } from '../../../../src/Modules/LAN/Renderer/PairingShown'

type Shown = LanWorld & ReturnType<typeof mountComponent<typeof PairingDialogs>>

const ANA = { fp: ANA_FP, name: 'Ana' }
const copyText = (): Promise<{ ok: boolean }> => Promise.resolve({ ok: true })

async function shown(prepare: (world: LanWorld) => void = (): void => undefined): Promise<Shown> {
  const world = lanWorld()
  const { store, pinia } = world
  const mounted = { ...world, ...mountComponent(PairingDialogs, { store, copyText }, { pinia }) }
  await mounted.settle()
  prepare(world)
  await mounted.settle()
  return mounted
}

const withOffer = (world: LanWorld): void => {
  Object.assign(world.store, { offers: [offerOf()], offerQueue: ['offer-1'] })
}

const titles = (mounted: Shown): (string | null)[] =>
  [...mounted.root.querySelectorAll('.dialog h3')].map((title) => title.textContent)

const onScreen = (role: string, stage: string): ((world: LanWorld) => void) => {
  const pairing: PairingShown = { id: 'request-1', role, stage, fp: ANA_FP, name: 'Ana' }
  return ({ store }) => {
    Object.assign(store, { pairing })
  }
}

describe('PairingDialogs', () => {
  it('reads what main holds once shown, and shows nothing while nothing is going on', async () => {
    const mounted = await shown()
    expect(mounted.main.asked.map(([name]) => name)).toEqual(['lan:state', 'lan:items'])
    expect(titles(mounted)).toEqual([])
  })

  it.each([
    ['adder', 'connecting', 'Add Ana'],
    ['adder', 'enter-code', 'Add Ana'],
    ['holder', 'show-code', 'Ana wants to add you'],
    ['adder', 'confirming', 'Waiting for Ana'],
    ['holder', 'confirm', 'Add Ana?'],
    ['adder', 'mismatch', 'Code didn’t match']
  ])('shows the %s at %s as one dialog', async (role, stage, title) => {
    expect(titles(await shown(onScreen(role, stage)))).toEqual([title])
  })

  it.each([
    ['holder', 'waiting'],
    ['adder', 'added']
  ])('shows nothing for the %s while %s', async (role, stage) => {
    expect(titles(await shown(onScreen(role, stage)))).toEqual([])
  })

  it('pops up what was sent while nothing is being added, and not while something is', async () => {
    expect(titles(await shown(withOffer))).toEqual(['Ana shared a diff'])
    const busy = await shown((world) => {
      withOffer(world)
      onScreen('adder', 'enter-code')(world)
    })
    expect(titles(busy)).toEqual(['Add Ana'])
  })

  it('asks before it stops sharing, and says when someone stopped', async () => {
    const mounted = await shown(({ store }) => {
      Object.assign(store, { confirmStop: ANA, revokedBy: ANA })
    })
    expect(titles(mounted)).toEqual(['Stop sharing with Ana?', 'Ana stopped sharing with you'])
  })
})
