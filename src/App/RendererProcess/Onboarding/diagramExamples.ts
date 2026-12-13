import {
  EXAMPLE_TAG,
  MERMAID_EXAMPLE,
  MERMAID_EXAMPLE_V2
} from '../../../Modules/Snippets/renderer'
import type { DiagramExamples } from '../../../Modules/Onboarding/renderer'
import { t } from '../../../Shared/Ui/Locale/t'
import { useSnippetStore } from '../Snippets/useSnippetStore'

const exampleId = async (seed: typeof MERMAID_EXAMPLE): Promise<string | null> => {
  const snippets = useSnippetStore()
  const name = t(seed.nameKey)
  const found = snippets.entries.find(
    (entry) => entry.name === name && entry.tags.includes(EXAMPLE_TAG)
  )
  if (found?.id !== undefined) return found.id
  const { content, language, tags } = seed
  return snippets.create({ content, language, tags, name, shouldMark: false })
}

// The two diagrams the Diagrams tour compares, put back where they were
// deleted or the profile predates the second. Null where the library
// cannot take them.
export async function diagramExamples(): Promise<DiagramExamples | null> {
  const second = await exampleId(MERMAID_EXAMPLE_V2)
  const first = await exampleId(MERMAID_EXAMPLE)
  return first === null || second === null ? null : { example: first, v2: second }
}
