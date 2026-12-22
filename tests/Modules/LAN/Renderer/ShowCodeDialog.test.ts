import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ShowCodeDialog from '../../../../src/Modules/LAN/Renderer/ShowCodeDialog.vue'
import { mountComponent } from '../../../Shared/Ui/mountComponent'
import { ANA_FP, type LanWorld, lanWorld } from './lanStoreFake'
import type { PairingShown } from '../../../../src/Modules/LAN/Renderer/PairingShown'

const NOW = 1_700_000_000_000
const showing = (changes: Partial<PairingShown> = {}): PairingShown => ({
  id: 'request-1',
  role: 'holder',
  stage: 'show-code',
  fp: ANA_FP,
  name: 'Ana',
  code: 'ABC234',
  expiresAt: NOW + 120_000,
  ...changes
})

interface Shown extends LanWorld {
  readonly copied: string[]
  readonly mounted: ReturnType<typeof mountComponent>
}

function shown(pairing: PairingShown): Shown {
  const world = lanWorld()
  const copied: string[] = []
  const copyText = (text: string): Promise<{ ok: boolean }> => {
    copied.push(text)
    return Promise.resolve({ ok: true })
  }
  const { store, pinia } = world
  const mounted = mountComponent(ShowCodeDialog, { store, pairing, copyText }, { pinia })
  return { ...world, copied, mounted }
}

beforeEach(() => {
  vi.useFakeTimers({ now: NOW })
})

afterEach(() => {
  vi.useRealTimers()
})

describe('ShowCodeDialog', () => {
  it('shows the code in two halves, and how long it lasts', () => {
    const { mounted } = shown(showing())
    expect(mounted.find('.dialog h3').textContent).toBe('Ana wants to add you')
    expect(mounted.find('[data-testid="lan-code"] .code').textContent).toBe('ABC 234')
    expect(mounted.find('.expires .time').textContent).toBe('2:00')
  })

  it('copies the code on a click, and says so for a moment', async () => {
    const { mounted, copied } = shown(showing())
    expect(mounted.findAll('.copied-hint')).toEqual([])
    mounted.find('[data-testid="lan-code"]').click()
    await mounted.settle()
    expect(copied).toEqual(['ABC234'])
    expect(mounted.find('.copied-hint').textContent).toBe('Copied')
    await vi.advanceTimersByTimeAsync(2000)
    expect(mounted.findAll('.copied-hint')).toEqual([])
  })

  it('copies nothing but an empty code while it has none', async () => {
    const { mounted, copied } = shown(showing({ code: undefined, expiresAt: undefined }))
    expect(mounted.find('[data-testid="lan-code"] .code').textContent).toBe(' ')
    expect(mounted.find('.expires .time').textContent).toBe('0:00')
    mounted.find('[data-testid="lan-code"]').click()
    await mounted.settle()
    expect(copied).toEqual([''])
  })

  it.each([
    ['Cancel, a plain button with no primary beside it', '.dialog-actions .btn:not(.btn-ghost)'],
    ['the close button', '.dialog-close']
  ])('cancels the request on %s', (_name, selector) => {
    const { mounted, main, store } = shown(showing())
    store.pairing = showing()
    mounted.find(selector).click()
    expect(store.pairing).toBeNull()
    expect(main.asked).toEqual([['lan:cancel', { id: 'request-1' }]])
  })
})
