import { afterEach, describe, expect, it, vi } from 'vitest'
import TipShowMe from '../../../../../src/Modules/Onboarding/Renderer/Components/TipShowMe.vue'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'

afterEach(() => {
  vi.restoreAllMocks()
})

const RECT = { x: 100, y: 200, w: 60, h: 20 }

type Mounted = ReturnType<typeof mountComponent<typeof TipShowMe>>

const noteOf = (side?: string): Mounted =>
  mountComponent(TipShowMe, {
    tipId: 'snippet-colour',
    show: {
      target: '[data-snippet-id]',
      noteKey: 'tips.snippetColour.note',
      ...(side === undefined ? {} : { side })
    },
    rect: RECT
  })

describe('TipShowMe', () => {
  it('rings the control and notes under it, pointing up at its middle', () => {
    const mounted = noteOf()
    const note = mounted.find('.tip-note')
    expect(mounted.find('.target-ring').style.left).toBe('96px')
    expect(note.dataset['tipNote']).toBe('snippet-colour')
    expect(note.getAttribute('role')).toBe('status')
    expect(note.classList.contains('points-up')).toBe(true)
    expect(note.style.top).toBe('234px')
    expect(mounted.find('.tn-pointer').style.left).not.toBe('')
    expect(mounted.find('.tn-text').textContent).toBe('Right-click a row like this one.')
  })

  it('notes to the right of the control, pointing left at it', () => {
    const mounted = noteOf('right')
    const note = mounted.find('.tip-note')
    expect(note.classList.contains('points-left')).toBe(true)
    expect(note.style.left).toBe('174px')
    expect(mounted.find('.tn-pointer').style.top).not.toBe('')
  })

  it('sits above the control by the note’s own drawn height', async () => {
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(100)
    const mounted = noteOf('top')
    await mounted.settle()
    expect(mounted.find('.tip-note').style.top).toBe('86px')
  })
})
