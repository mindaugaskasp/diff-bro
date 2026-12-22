import { describe, expect, it } from 'vitest'
import { diagramChanges } from '../../../../../src/Modules/Comparison/Domain/ChangeStep/diagramChanges'
import type { GraphDiff } from '../../../../../src/Modules/Comparison/Domain/Diagram/GraphDiff'

const DIFF: GraphDiff = {
  nodes: [
    { id: 'a', label: 'Start', status: 'same' },
    { id: 'b', label: 'Old', status: 'removed' },
    { id: 'c d', label: 'New', status: 'added' },
    { id: 'e', label: 'Now', status: 'changed', was: 'Then' }
  ],
  edges: [
    { start: 'a', end: 'e', label: '', status: 'same' },
    { start: 'a', end: 'b', label: '', status: 'removed' },
    { start: 'a', end: 'c d', label: '', status: 'added' }
  ]
}

describe('diagramChanges', () => {
  it('lists the changed nodes as written, then the changed edges', () => {
    expect(diagramChanges(DIFF).map((change) => change.key)).toEqual([
      'node b',
      'node c d',
      'node e',
      'edge a\0b',
      'edge a\0c d'
    ])
  })

  it('knows a node by the id Mermaid drew it under, prefixed or not', () => {
    const [removed, added] = diagramChanges(DIFF)
    expect(removed?.drawnAs.test('flowchart-b-3')).toBe(true)
    expect(removed?.drawnAs.test('mermaid-7-flowchart-b-12')).toBe(true)
    expect(removed?.drawnAs.test('flowchart-bb-3')).toBe(false)
    expect(removed?.drawnAs.test('flowchart-b-3-label')).toBe(false)
    expect(added?.drawnAs.test('flowchart-c_d-1')).toBe(true)
  })

  it('knows an edge by its two ends, and not one whose end only starts alike', () => {
    const edge = diagramChanges(DIFF).at(3)
    expect(edge?.drawnAs.test('L_a_b_0')).toBe(true)
    expect(edge?.drawnAs.test('mermaid-7-L_a_b_0')).toBe(true)
    expect(edge?.drawnAs.test('L_a_b_c_0')).toBe(false)
    expect(edge?.drawnAs.test('flowchart-L_a_b_0-1')).toBe(false)
  })

  it('lists nothing for no picture', () => {
    expect(diagramChanges(null)).toEqual([])
  })
})
