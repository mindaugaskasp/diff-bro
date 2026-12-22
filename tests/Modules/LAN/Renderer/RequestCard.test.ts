import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import RequestCard from '../../../../src/Modules/LAN/Renderer/RequestCard.vue'
import { mountComponent } from '../../../Shared/Ui/mountComponent'
import { ANA_FP, type LanWorld, iconShapes, lanWorld, shapesIn } from './lanStoreFake'
import type { PairingShown } from '../../../../src/Modules/LAN/Renderer/PairingShown'

const NOW = 1_700_000_000_000

type Shown = LanWorld & ReturnType<typeof mountComponent<typeof RequestCard>>

const requestAt = (stage: string, changes: Partial<PairingShown> = {}): PairingShown => ({
  id: 'request-1',
  role: 'holder',
  stage,
  fp: ANA_FP,
  name: 'Ana',
  expiresAt: NOW + 90_000,
  ...changes
})

function shown(request: PairingShown): Shown {
  const world = lanWorld()
  world.store.requests = [request]
  world.store.isBellOpen = true
  const { store, pinia } = world
  return { ...world, ...mountComponent(RequestCard, { store, request }, { pinia }) }
}

beforeEach(() => {
  vi.useFakeTimers({ now: NOW })
})

afterEach(() => {
  vi.useRealTimers()
})

describe('RequestCard', () => {
  it('shows a live request with the time its code has left', async () => {
    const mounted = shown(requestAt('show-code'))
    expect(mounted.find('.card').classList.contains('faded')).toBe(false)
    expect(mounted.find('.name').textContent.trim()).toBe('Ana wants to add you')
    expect(mounted.find('.time').textContent).toBe('1:30 left')
    expect(mounted.find('.body').textContent).toBe('Your code is ready to share')
    expect(shapesIn(mounted.find('.glyph-well'))).toBe(iconShapes('key'))
    await vi.advanceTimersByTimeAsync(30_000)
    expect(mounted.find('.time').textContent).toBe('1:00 left')
  })

  it('shows a live request with no expiry as out of time', () => {
    const mounted = shown(requestAt('show-code', { expiresAt: undefined }))
    expect(mounted.find('.time').textContent).toBe('0:00 left')
  })

  it('fades a request that ended, with nothing left to do', () => {
    const mounted = shown(requestAt('expired'))
    expect(mounted.find('.card').classList.contains('faded')).toBe(true)
    expect(mounted.find('.name').textContent.trim()).toBe('Ana’s request ended')
    expect(mounted.find('.time').textContent).toBe('')
    expect(mounted.find('.body').textContent).toBe('Ask them to try again')
    expect(shapesIn(mounted.find('.glyph-well'))).toBe(iconShapes('clock'))
    expect(mounted.findAll('.actions')).toEqual([])
  })

  it('declines a live request, and tells main', () => {
    const mounted = shown(requestAt('show-code'))
    mounted.findAll('.actions button')[0]?.click()
    expect(mounted.store.requests).toEqual([])
    expect(mounted.main.asked).toEqual([['lan:cancel', { id: 'request-1' }]])
  })

  it('shows the code of a live request on screen', () => {
    const mounted = shown(requestAt('show-code'))
    mounted.findAll('.actions button')[1]?.click()
    expect(mounted.store.pairing?.id).toBe('request-1')
    expect(mounted.store.isBellOpen).toBe(false)
  })
})
