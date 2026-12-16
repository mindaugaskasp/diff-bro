// en-XA, the generated pseudolocale. It exists so a CI run can SEE what a unit test cannot:
// text never extracted stays plain ASCII, a container that cannot grow overflows the padding,
// and a mangled placeholder reads as literal text. Deterministic, so `--check` can fail on drift.
import { isBranch } from './catalogueLeaves.ts'

const ACCENTS: Readonly<Record<string, string>> = {
  a: 'à',
  b: 'ƀ',
  c: 'ç',
  d: 'đ',
  e: 'é',
  f: 'ƒ',
  g: 'ğ',
  h: 'ĥ',
  i: 'ĩ',
  j: 'ĵ',
  k: 'ķ',
  l: 'ł',
  m: 'ɱ',
  n: 'ń',
  o: 'ō',
  p: 'ƥ',
  q: 'ɋ',
  r: 'ř',
  s: 'ş',
  t: 'ţ',
  u: 'ū',
  v: 'ṽ',
  w: 'ŵ',
  x: 'ẋ',
  y: 'ŷ',
  z: 'ž',
  A: 'À',
  B: 'Ɓ',
  C: 'Ç',
  D: 'Đ',
  E: 'É',
  F: 'Ƒ',
  G: 'Ğ',
  H: 'Ĥ',
  I: 'Ĩ',
  J: 'Ĵ',
  K: 'Ķ',
  L: 'Ł',
  M: 'Ṁ',
  N: 'Ń',
  O: 'Ō',
  P: 'Ƥ',
  Q: 'Ɋ',
  R: 'Ř',
  S: 'Š',
  T: 'Ţ',
  U: 'Ū',
  V: 'Ṽ',
  W: 'Ŵ',
  X: 'Ẋ',
  Y: 'Ŷ',
  Z: 'Ž'
}

// Roughly what German and Finnish do to short English UI strings.
const PADDING = '·øé'
const PAD_RATIO = 0.4

// Interpolation and the plural separator are syntax: accenting either breaks the message.
// Two patterns because a /g/ regex carries lastIndex, and the classifier must be stateless.
const SYNTAX_SPLIT = /(\{[^}]*\}|\|)/gu
const IS_SYNTAX = /^(\{[^}]*\}|\|)$/u

const accent = (text: string): string =>
  text.replace(/[a-z]/giu, (letter) => ACCENTS[letter] ?? letter)

function padFor(text: string): string {
  const letters = text.replace(/[^\p{L}]/gu, '').length
  const want = Math.ceil(letters * PAD_RATIO)
  return Array.from({ length: want }, (...[, index]) =>
    PADDING.charAt(index % PADDING.length)
  ).join('')
}

export function pseudoText(message: unknown): string {
  const text = String(message)
  const parts = text.split(SYNTAX_SPLIT)
  const body = parts.map((part) => (IS_SYNTAX.test(part) ? part : accent(part))).join('')
  const pad = padFor(text)
  return `[${body}${pad ? ` ${pad}` : ''}]`
}

export interface PseudoTree {
  readonly [key: string]: PseudoTree | string
}

export function pseudoTree(tree: unknown): PseudoTree {
  if (!isBranch(tree)) return {}
  return Object.fromEntries(
    Object.entries(tree).map(([key, node]) => [
      key,
      isBranch(node) ? pseudoTree(node) : pseudoText(node)
    ])
  )
}

const withLfEndings = (text: string | null): string | null =>
  text === null ? null : text.replace(/\r\n/g, '\n')

// Line-ending agnostic: a Windows checkout hands the committed file back as CRLF.
export const isStaleGenerated = (current: string | null, expected: string): boolean =>
  withLfEndings(current) !== withLfEndings(expected)
