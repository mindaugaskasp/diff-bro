import { describe, expect, it } from 'vitest'
import ChangeStepper from '../../../../src/Shared/Ui/ChangeStep/ChangeStepper.vue'
import { mountComponent } from '../mountComponent'

describe('ChangeStepper', () => {
  it('says where the reader stands, between an arrow back and an arrow on', () => {
    const stepper = mountComponent(ChangeStepper, { place: 2, total: 5 })
    expect(stepper.find('.change-place').textContent).toBe('Change 2 of 5')
    expect(
      stepper
        .findAll('.btn.btn-square.change-step')
        .map((arrow) => arrow.getAttribute('aria-label'))
    ).toEqual(['Previous change (Shift+F7)', 'Next change (F7)'])
  })

  it('asks for a step back or a step on', () => {
    const stepper = mountComponent(ChangeStepper, { place: 2, total: 5 })
    const [back, onward] = stepper.findAll('.change-step')
    onward?.click()
    back?.click()
    expect(stepper.emissions('step')).toEqual([[1], [-1]])
  })

  it('is absent with no change to stand on', () => {
    const stepper = mountComponent(ChangeStepper, { place: 1, total: 0 })
    expect(stepper.root.querySelector('.change-steps')).toBeNull()
  })
})
