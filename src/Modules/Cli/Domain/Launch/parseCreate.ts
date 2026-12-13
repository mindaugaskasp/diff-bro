import type { Launch } from './Command'
import { isInteractiveFlag } from './isInteractiveFlag'
import { parseSnippetFlags } from './parseSnippetFlags'
import { snippetTail } from './snippetTail'
import type { Translate } from './Translate'

// One verb: with the interactive switch it asks in the terminal, without it the
// empty editor opens. Null for a noun it does not make.
export function parseCreate(
  noun: string | undefined,
  argv: unknown,
  translate: Translate
): Launch | null {
  if (noun !== 'snippet') return null
  const tail = snippetTail(argv)
  if (!tail.some(isInteractiveFlag)) return { command: { name: 'create-snippet' }, error: null }
  return parseSnippetFlags(
    tail.filter((word) => !isInteractiveFlag(word)),
    translate
  )
}
