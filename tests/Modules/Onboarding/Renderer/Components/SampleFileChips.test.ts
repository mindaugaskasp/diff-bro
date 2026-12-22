import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import SampleFileChips from '../../../../../src/Modules/Onboarding/Renderer/Components/SampleFileChips.vue'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'
import { storeOf } from '../onboardingStoreOf'

beforeEach(() => {
  setActivePinia(createPinia())
})

type Store = ReturnType<typeof storeOf>['tour']

function offering(): Store {
  const { tour } = storeOf()
  tour.$patch({ offer: true, tours: {} })
  return tour
}

describe('SampleFileChips', () => {
  it('draws nothing while the core tour is not on offer', () => {
    const { tour } = storeOf()
    tour.$patch({ offer: false })
    expect(mountComponent(SampleFileChips, { tour }).findAll('.sample-offer')).toEqual([])
  })

  it('offers the sample pair as the first of the core tour’s steps', () => {
    const mounted = mountComponent(SampleFileChips, { tour: offering() })
    expect(mounted.find('.so-label').textContent).toContain('1')
    expect(mounted.find('.so-label').textContent).toContain('3')
    const chips = mounted.findAll('.so-chip')
    expect(chips.map((chip) => chip.textContent.trim())).toEqual([
      'config-v1.json',
      'config-v2.json'
    ])
    expect(chips.every((chip) => chip.getAttribute('draggable') === 'true')).toBe(true)
  })

  it('hands a dragged chip’s transfer to the parent', () => {
    const mounted = mountComponent(SampleFileChips, { tour: offering() })
    const transfer = { types: ['Files'] }
    const dragged = new Event('dragstart')
    Object.defineProperty(dragged, 'dataTransfer', { ['value']: transfer })
    mounted.findAll('.so-chip')[1]?.dispatchEvent(dragged)
    expect(mounted.emissions('drag')).toEqual([[transfer]])
  })

  it('starts the core tour on Load, and ends the offer on Skip', async () => {
    const tour = offering()
    const mounted = mountComponent(SampleFileChips, { tour })
    const [load, skip] = mounted.findAll('.so-actions button')
    load?.click()
    await mounted.settle()
    expect(tour.running?.id).toBe('core')
    skip?.click()
    await mounted.settle()
    expect([tour.isRunning, tour.offer]).toEqual([false, false])
    expect(mounted.findAll('.sample-offer')).toEqual([])
  })

  it('offers both as buttons, Skip the dismissive one, and no link', () => {
    const mounted = mountComponent(SampleFileChips, { tour: offering() })
    const classes = mounted.findAll('.so-actions button').map((button) => button.className)
    expect(classes).toEqual(['btn btn-sm', 'btn btn-sm btn-ghost'])
    expect(mounted.findAll('.link-btn')).toEqual([])
  })
})
