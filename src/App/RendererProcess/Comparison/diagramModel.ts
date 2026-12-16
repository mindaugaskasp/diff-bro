import {
  type Graph,
  MERMAID_CONFIG,
  diagramFault,
  graphOf
} from '../../../Modules/Comparison/renderer'
import { withMermaid } from './withMermaid'

// A Mermaid source as a graph: a fault for what does not parse, null for a
// kind of diagram with no graph. Mermaid's own parser does the reading and
// nothing is drawn.
export async function diagramModel(text: unknown): Promise<Graph | { error: string } | null> {
  return withMermaid(async (mermaid) => {
    mermaid.initialize(MERMAID_CONFIG)
    try {
      const source = typeof text === 'string' ? text : ''
      // Mermaid's parse() hands back the type alone; the parsed model is only here.
      // eslint-disable-next-line @typescript-eslint/no-deprecated -- see above
      return graphOf(await mermaid.mermaidAPI.getDiagramFromText(source))
    } catch (fault) {
      return { error: diagramFault(fault) }
    }
  })
}
