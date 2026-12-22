import { afterEach, describe, expect, it, vi } from 'vitest'
import { TOURS } from '../../../../../src/Modules/Onboarding/Domain/Tour/tours'
import CoachMark from '../../../../../src/Modules/Onboarding/Renderer/Components/CoachMark.vue'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'
import type { TourStep } from '../../../../../src/Modules/Onboarding/Domain/Tour/TourStep'

afterEach(() => {
  vi.restoreAllMocks()
})

const RECT = { x: 100, y: 200, w: 60, h: 20 }

function stepOf(tourId: string, stepId: string): TourStep {
  const step = TOURS.find((tour) => tour.id === tourId)?.steps.find((one) => one.id === stepId)
  if (!step) throw new Error(`no step ${tourId}/${stepId}`)
  return step
}

type Mounted = ReturnType<typeof mountComponent<typeof CoachMark>>

const markFor = (step: TourStep, keys: readonly string[] = []): Mounted =>
  mountComponent(CoachMark, {
    step,
    labelKey: 'onboarding.tryIt',
    stepNumber: 2,
    stepCount: 3,
    rect: RECT,
    keys
  })

describe('CoachMark', () => {
  it('notes a step under its target with its label, title and the keys it names', () => {
    const mounted = markFor(stepOf('core', 'save'), ['⌘', 'S'])
    const mark = mounted.find('.coach-mark')
    expect(mark.classList.contains('points-up')).toBe(true)
    expect(mark.style.top).toBe('234px')
    expect(mounted.find('.cm-pointer').style.left).not.toBe('')
    expect(mounted.find('.cm-label').textContent).toContain('2')
    expect(mounted.find('.cm-title').textContent).not.toBe('')
    expect(mounted.findAll('.cm-keys kbd').map((key) => key.textContent)).toEqual(['⌘', 'S'])
    expect(mounted.findAll('.cm-actions, .cm-name, .cm-token')).toEqual([])
  })

  it('notes inside a typing area, its blanks as chips, with the action to fill them', () => {
    const mounted = markFor(stepOf('snippets', 'blank'))
    expect(mounted.find('.coach-mark').classList.contains('points-left')).toBe(true)
    expect(mounted.find('.cm-pointer').style.top).not.toBe('')
    expect(mounted.findAll('.cm-token').map((token) => token.textContent)).toEqual([
      '{{service}}',
      '{{today}}'
    ])
    expect(mounted.find('.cm-link').textContent.trim()).not.toBe('')
  })

  it('notes a drop zone with no pointer, naming what to drop in bold', () => {
    const mounted = markFor(stepOf('diagrams', 'drop'))
    expect(mounted.find('.coach-mark').classList.contains('points-none')).toBe(true)
    expect(mounted.findAll('.cm-pointer')).toEqual([])
    expect(mounted.find('.cm-name').textContent).not.toBe('')
  })

  it('has an empty body for a step with no words of its own', () => {
    const mounted = markFor(stepOf('core', 'drop'))
    expect(mounted.find('.cm-body').textContent).toBe('')
  })

  it('sits by its own drawn height once drawn', async () => {
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(100)
    const mounted = markFor({ ...stepOf('core', 'save'), side: 'top' })
    await mounted.settle()
    expect(mounted.find('.coach-mark').style.top).toBe('86px')
  })

  it('asks to skip the tour, or to take the step’s action', () => {
    const mounted = markFor(stepOf('snippets', 'blank'))
    mounted.find('.cm-skip').click()
    mounted.find('.cm-link').click()
    expect(mounted.emissions('skip')).toEqual([[]])
    expect(mounted.emissions('action')).toEqual([[]])
  })
})
