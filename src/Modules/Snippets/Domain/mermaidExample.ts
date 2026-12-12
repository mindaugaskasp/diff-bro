import { EXAMPLE_TAG } from './exampleTag'
import type { SeedSnippet } from './SeedSnippet'

// Seeded into an empty library, so a first-time reader sees a real snippet.
export const MERMAID_EXAMPLE: SeedSnippet = {
  nameKey: 'snippetNotices.exampleMermaidDiagram',
  language: 'mermaid',
  tags: [EXAMPLE_TAG],
  content: `flowchart TD
    A[New snippet] --> B{Syntax?}
    B -- Mermaid --> C[Live diagram preview]
    B -- Anything else --> D[Syntax-highlighted text]
    C --> E[Expand for a zoomable view]
    C --> F[Encrypted at rest, like every snippet]
    D --> F`
}
