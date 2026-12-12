import { EXAMPLE_TAG } from './exampleTag'
import type { SeedSnippet } from './SeedSnippet'

// A Claude prompt with blanks: copying it asks for them to be filled first.
export const CLAUDE_EXAMPLE: SeedSnippet = {
  nameKey: 'snippetNotices.exampleClaudeReviewPrompt',
  language: 'claude',
  tags: [EXAMPLE_TAG, 'prompt'],
  content: `Review the {{language}} changes in {{file}} for correctness, edge cases, and {{concern}}.

Reply with a prioritized list — most critical first — and suggest a fix for each.`
}
