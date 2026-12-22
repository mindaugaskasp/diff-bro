import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ConfirmCodeDialog from '../../../../src/Modules/LAN/Renderer/ConfirmCodeDialog.vue'
import { mountComponent } from '../../../Shared/Ui/mountComponent'
import { ANA_FP, type LanWorld, lanWorld } from './lanStoreFake'
import type { PairingShown } from '../../../../src/Modules/LAN/Renderer/PairingShown'

const NOW = 1_700_000_000_000
const confirming = (role: string, changes: Partial<PairingShown> = {}): PairingShown => ({
  id: 'request-1',
  role,
  stage: role === 'holder' ? 'confirm' : 'confirming',
  fp: ANA_FP,
  name: 'Ana',
  confirm: 'FHMA',
  expiresAt: NOW + 65_000,
  ...changes
})

function shown(pairing: PairingShown): LanWorld & ReturnType<typeof mountComponent> {
  const world = lanWorld()
  world.store.pairing = pairing
  const { store, pinia } = world
  return { ...world, ...mountComponent(ConfirmCodeDialog, { store, pairing }, { pinia }) }
}

beforeEach(() => {
  vi.useFakeTimers({ now: NOW })
})

afterEach(() => {
  vi.useRealTimers()
})

describe('ConfirmCodeDialog', () => {
  it('asks the holder to check the code, and counts down to when it expires', async () => {
    const mounted = shown(confirming('holder'))
    expect(mounted.find('.dialog h3').textContent).toBe('Add Ana?')
    expect(mounted.find('[data-testid="lan-confirm-code"]').textContent).toBe('FHMA')
    expect(mounted.find('.expires').textContent).toBe('Expires in 1:05')
    await vi.advanceTimersByTimeAsync(5000)
    expect(mounted.find('.expires .time').textContent).toBe('1:00')
  })

  it.each([
    ['Add', '.btn-primary', true],
    ['Decline', '.btn-ghost', false]
  ])('tells main the holder pressed %s', (_name, selector, isAccepted) => {
    const mounted = shown(confirming('holder'))
    mounted.find(selector).click()
    expect(mounted.main.asked).toEqual([['lan:confirm', { id: 'request-1', isAccepted }]])
  })

  it('declines when the holder closes it', () => {
    const mounted = shown(confirming('holder'))
    mounted.find('.dialog-close').click()
    expect(mounted.store.pairing).toBeNull()
    expect(mounted.main.asked).toEqual([['lan:confirm', { id: 'request-1', isAccepted: false }]])
  })

  it.each([
    ['Cancel, a plain button with no primary beside it', '.dialog-actions .btn:not(.btn-ghost)'],
    ['the close button', '.dialog-close']
  ])('lets the adder waiting on it cancel with %s', (_name, selector) => {
    const mounted = shown(confirming('adder'))
    expect(mounted.find('.dialog h3').textContent).toBe('Waiting for Ana')
    expect(mounted.find('.dialog-note').textContent).toBe('Their screen should show this code.')
    mounted.find(selector).click()
    expect(mounted.main.asked).toEqual([['lan:cancel', { id: 'request-1' }]])
  })

  it('shows a request with no expiry as expired', () => {
    const mounted = shown(confirming('holder', { expiresAt: undefined }))
    expect(mounted.find('.expires .time').textContent).toBe('0:00')
  })
})
