import { base64Decode } from './base64Decode'

const RUN = /[A-Za-z0-9+/_-]{8,}={0,2}/g
const SYMBOL = /[-_+/]/g
const MIN_RUN_CHARS = 8
const MIN_SPLIT_PART_CHARS = 12
const MAX_SYMBOLS_SEARCHED = 16
const UNPRINTABLE = /[^\P{Cc}\t\n\r]|[\p{Cn}\p{Co}\p{Cs}]/u

interface Span {
  readonly start: number
  readonly end: number
}

function printableOf(part: string, minimumChars: number): string | null {
  if (part.replace(/=+$/, '').length < minimumChars) return null
  try {
    const decoded = base64Decode(part)
    return UNPRINTABLE.test(decoded) ? null : decoded
  } catch {
    return null
  }
}

// Longest first: every span that starts and ends at a symbol or an edge of the run.
function spansOf(run: string): Span[] {
  const symbols = [...run.matchAll(SYMBOL)].map((match) => match.index)
  const searched = symbols.length > MAX_SYMBOLS_SEARCHED ? [] : symbols
  const starts = [0, ...searched.map((index) => index + 1)]
  const ends = [run.length, ...searched.toReversed()]
  return starts.flatMap((start) => ends.map((end) => ({ start, end })))
}

// A symbol may be data or a joiner like TEST-<part>, so the longest span that decodes wins.
function firstPart(run: string): (Span & { readonly decoded: string }) | null {
  for (const span of spansOf(run)) {
    const part = run.slice(span.start, span.end)
    const decoded = printableOf(part, part === run ? MIN_RUN_CHARS : MIN_SPLIT_PART_CHARS)
    if (decoded !== null) return { ...span, decoded }
  }
  return null
}

function decodedRun(run: string): string {
  const found = firstPart(run)
  if (!found) return run
  const joiner = run.slice(found.end, found.end + 1)
  return run.slice(0, found.start) + found.decoded + joiner + decodedRun(run.slice(found.end + 1))
}

// The text with each Base64 part decoded and the rest untouched. Throws when
// nothing decodes, as base64Decode does, so a caller reports one way.
export function base64DecodeParts(text: string): string {
  try {
    return base64Decode(text)
  } catch (wholeTextFault) {
    const decoded = text.replaceAll(RUN, (run) => decodedRun(run))
    if (decoded === text) throw wholeTextFault
    return decoded
  }
}
