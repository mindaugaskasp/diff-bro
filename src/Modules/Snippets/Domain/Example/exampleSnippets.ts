import { CLAUDE_EXAMPLE } from './claudeExample'
import { MERMAID_EXAMPLE } from './mermaidExample'
import { MERMAID_EXAMPLE_V2 } from './mermaidExampleV2'
import type { SeedSnippet } from './SeedSnippet'

// The second version first: the list is newest first, so the original lists
// above it.
export const EXAMPLE_SNIPPETS: readonly SeedSnippet[] = [
  MERMAID_EXAMPLE_V2,
  MERMAID_EXAMPLE,
  CLAUDE_EXAMPLE
]
