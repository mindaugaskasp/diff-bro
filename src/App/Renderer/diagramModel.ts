import { type Graph, diagramFault, graphOf } from '../../Modules/Comparison/renderer'
import { MERMAID_BASE_CONFIG } from '../../renderer/src/utils/mermaid.js'

// A Mermaid source as a graph: a fault for what does not parse, null for a
// kind of diagram with no graph. Mermaid's own parser does the reading and
// nothing is drawn.
export async function diagramModel(text: unknown): Promise<Graph | { error: string } | null> {
  const { default: mermaid } = await import('mermaid')
  // An uninitialised Mermaid knows no diagram type at all.
  mermaid.initialize({ ...MERMAID_BASE_CONFIG, securityLevel: 'strict' })
  try {
    const source = typeof text === 'string' ? text : ''
    // Mermaid's parse() hands back the type alone; the parsed model is only here.
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- see above
    return graphOf(await mermaid.mermaidAPI.getDiagramFromText(source))
  } catch (fault) {
    return { error: diagramFault(fault) }
  }
}
