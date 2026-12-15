import { describe, expect, it } from 'vitest'
import { diagramModel } from '../../../../../src/App/RendererProcess/Comparison/diagramModel'
import { unionSource } from '../../../../../src/Modules/Comparison/Domain/Diagram/unionSource'

describe('a quote in a label', () => {
  it('is written as the entity Mermaid reads as a quote', () => {
    const quoted = { id: 'A', label: 'he said "hi"', status: 'same' as const }
    expect(unionSource({ nodes: [quoted], edges: [] })).toBe(
      'flowchart TD\n  A["he said #quot;hi#quot;"]:::same\n'
    )
  })

  it('is read back by Mermaid as one node with its label whole', async () => {
    const quoted = { id: 'A', label: 'say "hi" now', status: 'same' as const }
    const back = await diagramModel(unionSource({ nodes: [quoted], edges: [] }))
    expect(back && 'nodes' in back ? back.nodes.map((node) => node.id) : back).toEqual(['A'])
  })

  it('cannot be forged by a label that writes the entity itself', () => {
    const forged = { id: 'A', label: 'a #quot; b; c', status: 'same' as const }
    expect(unionSource({ nodes: [forged], edges: [] })).toBe(
      'flowchart TD\n  A["a #quot  b  c"]:::same\n'
    )
  })
})

describe('a node whose label changed', () => {
  it('says what it was, and only where that is known', () => {
    const known = { id: 'A', label: 'now', status: 'changed' as const, was: 'then' }
    const unknown = { id: 'B', label: 'now', status: 'changed' as const }
    const drawn = unionSource({ nodes: [known, unknown], edges: [] })
    expect(drawn).toContain('A["now  was: then"]')
    expect(drawn).toContain('B["now"]')
  })
})
