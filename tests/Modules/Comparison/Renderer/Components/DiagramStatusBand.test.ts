import { describe, expect, it } from 'vitest'
import { diffDiagrams } from '../../../../../src/Modules/Comparison/Domain/Diagram/diffDiagrams'
import DiagramStatusBand from '../../../../../src/Modules/Comparison/Renderer/Components/DiagramStatusBand.vue'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'

const FULL = diffDiagrams(
  {
    nodes: [
      { id: 'a', label: 'Start' },
      { id: 'b', label: 'Old' },
      { id: 'd', label: 'Was' }
    ],
    edges: [{ start: 'a', end: 'b', label: '' }]
  },
  {
    nodes: [
      { id: 'a', label: 'Start' },
      { id: 'c', label: 'New' },
      { id: 'd', label: 'Now' }
    ],
    edges: [{ start: 'a', end: 'c', label: '' }]
  }
)

const QUIET = { full: FULL, isDrifting: false, hiddenCount: 0, place: 1, changeCount: 0 }

const textOf = (element: Element): string => element.textContent.replaceAll(/\s+/g, ' ').trim()

describe('DiagramStatusBand', () => {
  it('counts the nodes and edges that came, went or changed', () => {
    const band = mountComponent(DiagramStatusBand, QUIET)
    expect(band.findAll('.status-band > span:not(.band-end)').map(textOf)).toEqual([
      'Nodes 1 added · 1 changed · 1 removed',
      'Edges 1 added · 1 removed'
    ])
  })

  it('says nothing of a picture that was never compared', () => {
    const band = mountComponent(DiagramStatusBand, { ...QUIET, full: null })
    expect(textOf(band.root)).toBe('')
  })

  it('says two drawings were laid out apart, and how much a focused one left out', () => {
    const band = mountComponent(DiagramStatusBand, { ...QUIET, isDrifting: true, hiddenCount: 4 })
    expect(textOf(band.find('.dg-drift'))).toBe('Each side laid out on its own')
    expect(textOf(band.find('.dg-hidden'))).toBe('4 unchanged hidden')
  })

  it('ends with where the reader stands among the changes, and passes a step on', () => {
    const band = mountComponent(DiagramStatusBand, { ...QUIET, place: 2, changeCount: 5 })
    expect(textOf(band.find('.band-end > :last-child .change-place'))).toBe('Change 2 of 5')
    band.find('button[aria-label="Previous change (Shift+F7)"]').click()
    expect(band.emissions('step')).toEqual([[-1]])
  })
})
