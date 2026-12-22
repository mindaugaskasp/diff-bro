// The checkable half of "Labels follow one vocabulary" in docs/standards.md.
import { catalogueLeaves } from './catalogueLeaves.ts'

const SMALL_WORDS = new Set([
  'a',
  'an',
  'and',
  'as',
  'at',
  'by',
  'for',
  'in',
  'of',
  'on',
  'or',
  'the',
  'to',
  'vs'
])

const RETIRED: readonly (readonly [RegExp, string])[] = [
  [/\bsend my (public )?key\b/i, 'Share is the verb for your key'],
  [/\bexport my public key\b/i, 'Share is the verb for your key'],
  [/\bpaste text mode\b/i, 'it is Paste mode'],
  [/\bsave (snippet )?as file\b/i, 'writing to disk is Export'],
  [/\bbottom of the rail\b/i, 'Keys moved to Security ▸ Trusted Keys'],
  [/\b(un)?favou?rites?\b/i, 'a starred item is Pinned: Pin, Unpin']
]

const isTitleCase = (label: string): boolean =>
  label
    .split(/\s+/)
    .filter((word) => /^[a-z]/i.test(word))
    .every((word, i) => i === 0 || SMALL_WORDS.has(word) || /^[A-Z]/.test(word))

function retiredWording(path: string, label: string): string[] {
  return RETIRED.flatMap(([pattern, why]) => {
    const hit = pattern.exec(label)?.[0]
    return hit === undefined ? [] : [`${path}: retired wording ${JSON.stringify(hit)} (${why})`]
  })
}

function caseProblems(path: string, label: string): string[] {
  if (!path.startsWith('menu.') || isTitleCase(label)) return []
  return [`${path}: menu items are Title Case (${JSON.stringify(label)})`]
}

export function labelProblems(tree: unknown): string[] {
  return catalogueLeaves(tree).flatMap(([path, label]) => [
    ...caseProblems(path, label),
    ...retiredWording(path, label)
  ])
}
