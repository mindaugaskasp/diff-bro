import { describe, expect, it } from 'vitest'
import TargetRing from '../../../../../src/Modules/Onboarding/Renderer/Components/TargetRing.vue'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'

const RECT = { x: 100, y: 50, w: 80, h: 30 }

describe('TargetRing', () => {
  it('rings its target four pixels outside it, hidden from assistive technology', () => {
    const ring = mountComponent(TargetRing, { rect: RECT }).find('.target-ring')
    expect([ring.style.left, ring.style.top, ring.style.width, ring.style.height]).toEqual([
      '96px',
      '46px',
      '88px',
      '38px'
    ])
    expect(ring.getAttribute('aria-hidden')).toBe('true')
    expect(ring.classList.contains('zone')).toBe(false)
  })

  it('marks a drop zone', () => {
    const ring = mountComponent(TargetRing, { rect: RECT, isZone: true }).find('.target-ring')
    expect(ring.classList.contains('zone')).toBe(true)
  })
})
