import { fillVars } from '../../../../Modules/Snippets/renderer'
import { useSnippetStore } from '../useSnippetStore'

interface Copied {
  readonly name: string
  readonly content: string
  readonly language: string
  readonly snippetId: string | null
}

// A snippet with blanks asks for them first; one without is copied. It
// answers whether it copied, so the button flashes only then.
export async function hasCopiedContent({
  name,
  content,
  language,
  snippetId
}: Copied): Promise<boolean> {
  if (!content) return false
  if (fillVars(language, content).length > 0) {
    useSnippetStore().pendingFill = { name: name.trim() || undefined, content, snippetId }
    return false
  }
  await window.api.copyText(content)
  return true
}
