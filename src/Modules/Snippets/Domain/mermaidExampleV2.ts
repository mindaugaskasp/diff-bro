import { EXAMPLE_TAG } from './exampleTag'
import type { SeedSnippet } from './SeedSnippet'

// The same flow, one node renamed and one added: what the Diagrams tour
// compares.
export const MERMAID_EXAMPLE_V2: SeedSnippet = {
  nameKey: 'snippetNotices.exampleMermaidDiagramV2',
  language: 'mermaid',
  tags: [EXAMPLE_TAG],
  content: `flowchart TD
    A[New snippet] --> B{Syntax?}
    B -- Mermaid --> C[Live diagram preview]
    B -- Anything else --> D[Syntax-highlighted text]
    C --> E[Expand to zoom and pan]
    C --> F[Encrypted at rest, like every snippet]
    C --> G[Compare two versions as a picture]
    D --> F`
}
