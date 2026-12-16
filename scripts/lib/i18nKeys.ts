// Static key extraction for the i18n guard. A regex rather than a parse: the calls are,
// in practice, always `t('literal')`, and a key built at runtime is REPORTED, not ignored.
import { catalogueEntries } from './catalogueLeaves.ts'

export interface SourceLine {
  readonly line: number
  readonly text: string
}

// `(?<![\w$.])` so `format(`, `split(` and `await import(` are not read as calls.
const LITERAL_KEY = /(?<![\w$.])\$?t\(\s*(['"])([^'"]+)\1/gu
// <i18n-t keypath="…">: a typo here renders the id on screen with the build still green.
const KEYPATH_ATTR = /(?<!:)keypath="([^"]+)"/gu
const DYNAMIC_KEY = /(?<![\w$.])\$?t\(\s*[^'")\s]/u
// Prose ABOUT t() is not a call site.
const COMMENT = /^\s*(\/\/|\/?\*)/u
// Domain/ exports key IDs on a `*Key` property; a dotted value is required.
const KEY_PROP = /\b\w*Key:\s*(['"])([\w$]+(?:\.[\w$]+)+)\1/gu
// Deliberately generous: the caller intersects it with the real catalogue.
const DOTTED_LITERAL = /(['"])([^'"\s]*\.[^'"\s]*)\1/gu

const groupsOf = (source: string, pattern: RegExp, group: number): string[] =>
  [...source.matchAll(pattern)].flatMap((match) => match[group] ?? [])

export function keysUsedIn(source: string): string[] {
  const found = new Set([
    ...groupsOf(source, LITERAL_KEY, 2),
    ...groupsOf(source, KEY_PROP, 2),
    ...groupsOf(source, KEYPATH_ATTR, 1)
  ])
  return [...found].toSorted()
}

export function dynamicKeyLines(source: string): SourceLine[] {
  return source
    .split('\n')
    .map((text, i) => ({ line: i + 1, text: text.trim() }))
    .filter(({ text }) => !COMMENT.test(text) && DYNAMIC_KEY.test(text))
}

export function dottedLiteralsIn(source: string): string[] {
  return [...new Set(groupsOf(source, DOTTED_LITERAL, 2))]
}

export function catalogueKeys(tree: unknown): string[] {
  return catalogueEntries(tree)
    .map(([path]) => path)
    .toSorted()
}
