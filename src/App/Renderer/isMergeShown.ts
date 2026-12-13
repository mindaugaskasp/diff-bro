import type { MergeShown } from './MergeShown'

const TEXTS = ['fileName', 'ours', 'theirs', 'oursName', 'theirsName']
const COUNTS = ['position', 'total']

const isOfKind = (found: unknown, kind: string): boolean =>
  found === undefined || typeof found === kind

// A merge launch as main forwards it: the conflicted text, with the sides, the
// names and the place in the walk where git had them.
export function isMergeShown(found: object): found is MergeShown {
  const fields: Readonly<Record<string, unknown>> = { ...found }
  const isAncestor = fields['base'] === null || isOfKind(fields['base'], 'string')
  return (
    typeof fields['content'] === 'string' &&
    isAncestor &&
    TEXTS.every((key) => isOfKind(fields[key], 'string')) &&
    COUNTS.every((key) => isOfKind(fields[key], 'number'))
  )
}
