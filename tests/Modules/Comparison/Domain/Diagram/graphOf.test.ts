import { describe, expect, it } from 'vitest'
import { graphOf } from '../../../../../src/Modules/Comparison/Domain/Diagram/graphOf'

const diagramOf = (model: object, type?: string): object => ({ db: model, type })

// Mermaid's own name for the reader of a model's graph.
const modelOf = (graph: object): object => ({ ['getData']: () => graph })

describe('what Mermaid parsed, as a graph', () => {
  it('reads ids and labels written as numbers, and takes anything else for nothing', () => {
    const model = modelOf({
      nodes: [
        { id: 7, text: 'seven', shape: 3 },
        { id: null, label: { rich: true } }
      ],
      edges: [{ start: 7, end: 'B', label: 2 }]
    })
    expect(graphOf(diagramOf(model, 'flowchart-v2'))).toEqual({
      type: 'flowchart-v2',
      nodes: [
        { id: '7', label: 'seven', shape: null, isGroup: false, parentId: null },
        { id: '', label: '', shape: null, isGroup: false, parentId: null }
      ],
      edges: [{ start: '7', end: 'B', label: '2' }]
    })
  })

  it('takes its kind from the model where the diagram names none, and says so where neither does', () => {
    const empty = { nodes: [], edges: [] }
    expect(graphOf(diagramOf({ ...modelOf(empty), type: 'state' }))?.type).toBe('state')
    expect(graphOf(diagramOf(modelOf(empty)))?.type).toBe('unknown')
  })

  it('is null for what holds no graph', () => {
    expect(graphOf(null)).toBeNull()
    expect(graphOf('flowchart')).toBeNull()
    expect(graphOf(diagramOf({}))).toBeNull()
    expect(graphOf(diagramOf(modelOf({ nodes: [] })))).toBeNull()
  })
})
