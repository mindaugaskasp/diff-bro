import { afterEach, describe, expect, it } from 'vitest'
import OnboardingSampleChips from '../../../../src/App/RendererProcess/Onboarding/OnboardingSampleChips.vue'
import { mountComponent } from '../../../Shared/Ui/mountComponent'

const SAMPLE_TYPE = 'application/x-diffbro-sample'

interface Carried {
  readonly kept: Map<string, string>
  readonly ['setData']: (kind: string, text: string) => void
  effectAllowed: string
}

const reported: unknown[] = []
const report = (event: ErrorEvent): void => {
  reported.push(event.error)
}

afterEach(() => {
  window.removeEventListener('error', report)
  reported.length = 0
})

function dragTransfer(): Carried {
  const kept = new Map<string, string>()
  return {
    kept,
    ['setData']: (kind, text): void => {
      kept.set(kind, text)
    },
    effectAllowed: 'none'
  }
}

function dragChip(transfer: Carried | null): void {
  const mounted = mountComponent(OnboardingSampleChips, {})
  const started = new Event('dragstart')
  if (transfer) Object.defineProperty(started, 'dataTransfer', { value: transfer })
  window.addEventListener('error', report)
  mounted.find('.so-chip').dispatchEvent(started)
}

describe('OnboardingSampleChips', () => {
  it('carries a dragged sample chip as the tour’s sample, to be copied', () => {
    const transfer = dragTransfer()
    dragChip(transfer)
    expect(transfer.kept.get(SAMPLE_TYPE)).toBe('core')
    expect(transfer.effectAllowed).toBe('copy')
  })

  it('lets a drag with nothing to carry go without failing', () => {
    dragChip(null)
    expect(reported).toEqual([])
  })
})
