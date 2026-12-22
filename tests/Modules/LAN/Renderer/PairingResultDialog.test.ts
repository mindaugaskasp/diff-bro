import { describe, expect, it } from 'vitest'
import PairingResultDialog from '../../../../src/Modules/LAN/Renderer/PairingResultDialog.vue'
import { mountComponent } from '../../../Shared/Ui/mountComponent'
import { ANA_FP, type LanWorld, askedNames, lanWorld } from './lanStoreFake'
import type { PairingShown } from '../../../../src/Modules/LAN/Renderer/PairingShown'

const requestAt = (role: string, stage: string): PairingShown => ({
  role,
  stage,
  fp: ANA_FP,
  name: 'Ana'
})

function shown(pairing: PairingShown): LanWorld & ReturnType<typeof mountComponent> {
  const world = lanWorld()
  world.store.pairing = pairing
  const { store, pinia } = world
  return { ...world, ...mountComponent(PairingResultDialog, { store, pairing }, { pinia }) }
}

describe('PairingResultDialog', () => {
  it('lets the side that asked try again after a wrong code', async () => {
    const mounted = shown(requestAt('adder', 'mismatch'))
    expect(mounted.find('.dialog h3').textContent).toBe('Code didn’t match')
    expect(mounted.find('.dialog-note').textContent).toBe(
      'Ask them to share their code again and retry.'
    )
    mounted.find('.btn-primary').click()
    await mounted.settle()
    expect(askedNames(mounted.main)).toEqual(['lan:add'])
    expect(mounted.store.pairing?.stage).toBe('connecting')
  })

  it('closes from the close button beside try again', () => {
    const mounted = shown(requestAt('adder', 'expired'))
    mounted.find('.btn-ghost').click()
    expect(mounted.store.pairing).toBeNull()
  })

  it('only closes a decline, which has nothing more to say', () => {
    const mounted = shown(requestAt('holder', 'declined'))
    expect(mounted.find('.dialog h3').textContent).toBe('Ana declined')
    expect(mounted.findAll('.dialog-note')).toEqual([])
    expect(mounted.findAll('.dialog-actions button')).toHaveLength(1)
    mounted.find('.btn-primary').click()
    expect(mounted.store.pairing).toBeNull()
  })

  it('says whose pairing request was cancelled', () => {
    const mounted = shown(requestAt('holder', 'cancelled'))
    expect(mounted.find('.dialog h3').textContent).toBe('Request cancelled')
    expect(mounted.find('.dialog-note').textContent).toBe('LAN pairing request cancelled from Ana.')
  })

  it('closes from its own close button', () => {
    const mounted = shown(requestAt('holder', 'cancelled'))
    mounted.find('.dialog-close').click()
    expect(mounted.store.pairing).toBeNull()
  })

  it('shows nothing for a request that has not ended', () => {
    const mounted = shown(requestAt('adder', 'enter-code'))
    expect(mounted.findAll('.dialog')).toEqual([])
  })
})
