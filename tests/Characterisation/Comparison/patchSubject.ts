// The one file that knows where a comparison is written out and routed:
// the unified diff and applying one, the HTML page of a comparison, the
// text of each side, where an opened file goes, and the banner offering to
// format. The suite beside it is frozen through the conversion; only these
// bindings move.
import * as html from '../../../src/renderer/src/utils/diffHtml.js'
import * as banner from '../../../src/renderer/src/utils/formatBanner.js'
import * as routing from '../../../src/renderer/src/utils/openWithRouting.js'
import * as sides from '../../../src/renderer/src/utils/sideText.js'
import * as unified from '../../../src/shared-legacy/unifiedDiff.js'

type Loose = (...given: readonly unknown[]) => unknown

const run = (legacy: unknown, ...given: readonly unknown[]): never =>
  (legacy as Loose)(...given) as never

// ── the unified diff ─────────────────────────────────────────────────────────

export const MAX_DIFF_LINES: number = unified.MAX_DIFF_LINES

export interface DiffLine {
  readonly sign: ' ' | '+' | '-'
  readonly text: string
  // Line numbers count from one; null where a side has no such line.
  readonly oldNo: number | null
  readonly newNo: number | null
}

interface Legacy {
  readonly error?: string
  readonly lines?: DiffLine[]
  readonly patch?: string
  readonly html?: string
  readonly output?: string
  readonly rejected?: number[]
}

// Every line of both sides, aligned; 'too-large' past the guard.
export function alignedLines(left: string, right: string): DiffLine[] | string {
  const told: Legacy = run(unified.diffLines, left, right)
  return told.error ?? told.lines ?? []
}

// The patch git would apply; empty for two identical sides.
export function unifiedPatch(
  ...[left, right, labels]: [string, string, { leftLabel?: string; rightLabel?: string }?]
): string {
  const told: Legacy =
    labels === undefined
      ? run(unified.toUnifiedDiff, left, right)
      : run(unified.toUnifiedDiff, left, right, labels)
  return told.error ?? told.patch ?? ''
}

export interface Applied {
  readonly output: string
  // The hunks that did not match the text, by position.
  readonly rejected: number[]
}

export function appliedPatch(text: string, patch: string): Applied | string {
  const told: Legacy = run(unified.applyUnifiedDiff, text, patch)
  return told.error ?? { output: told.output ?? '', rejected: told.rejected ?? [] }
}

// ── the HTML page of a comparison ────────────────────────────────────────────

export function diffHtml(
  ...[left, right, names]: [string, string, { leftName?: string; rightName?: string }?]
): string {
  const told: Legacy =
    names === undefined
      ? run(html.diffToHtml, left, right)
      : run(html.diffToHtml, left, right, names)
  return told.error ?? told.html ?? ''
}

// ── the text of each side ────────────────────────────────────────────────────

export interface SideFile {
  readonly name: string
  readonly content?: unknown
}

// What a comparison holds, as the side readers see it.
export interface Compared {
  readonly mode: 'files' | 'paste'
  readonly left?: SideFile | null
  readonly right?: SideFile | null
  readonly pasteLeft?: string
  readonly pasteRight?: string
  readonly pasteLeftFile?: SideFile | null
  readonly pasteRightFile?: SideFile | null
}

export const comparedSides = (compared: Compared): [SideFile, SideFile] =>
  run(sides.comparedSides, compared)
export const isCopyableSide = (file: unknown): boolean => run(sides.isCopyableSide, file)
export const copyableSide = (
  compared: Compared,
  side: 'left' | 'right'
): { name: string; content: string } | null => run(sides.copyableSide, compared, side)

// ── where an opened file goes ────────────────────────────────────────────────

export interface OpenTarget {
  readonly isNewTab: boolean
  readonly side: 'left' | 'right'
}

export function openWithTarget(tab: {
  isOpenWithTab: boolean | null
  hasLeft: boolean
  hasRight: boolean
}): OpenTarget {
  const active = tab.isOpenWithTab === null ? null : { openWith: tab.isOpenWithTab }
  const told: { ['newTab']: boolean; side: 'left' | 'right' } = run(routing.openWithTarget, {
    active,
    hasLeft: tab.hasLeft,
    hasRight: tab.hasRight
  })
  return { isNewTab: told.newTab, side: told.side }
}

export interface Drop {
  readonly count: number
  readonly targetSide: string | null
  readonly hasLeft: boolean
  readonly hasRight: boolean
  readonly isOnSnippet: boolean
}

export function shouldOpenDropAsSnippet(drop: Drop): boolean {
  const { isOnSnippet, ...rest } = drop
  return run(routing.opensDropAsSnippet, { ...rest, onSnippet: isOnSnippet })
}

// ── the banner offering to format ────────────────────────────────────────────

export interface FormatHint {
  readonly kind: 'json' | 'xml'
  readonly isValid: boolean
  readonly line?: number
  readonly column?: number
  readonly error?: string
}

export interface FormatBanner {
  readonly message: string
  // Nothing here can be formatted: both sides are malformed.
  readonly isInvalid: boolean
  readonly canFormatBoth: boolean
  readonly formatSide: 'left' | 'right' | null
  readonly formatLabel: string
  readonly dismissSides: ('left' | 'right')[]
}

// A translator that shows what it was asked: the key and what it was given.
function echo(key: string, named?: Readonly<Record<string, unknown>>): string {
  if (!named) return key
  const given = Object.entries(named).map(([name, held]) => `${name}=${String(held)}`)
  return `${key}(${given.join(',')})`
}

const legacyHint = (hint: FormatHint | null): object | null => {
  if (!hint) return null
  const { isValid, ...rest } = hint
  return { ...rest, valid: isValid }
}

export function formatBanner(
  left: FormatHint | null,
  right: FormatHint | null
): FormatBanner | null {
  const told = run(banner.mergeFormatBanner, legacyHint(left), legacyHint(right), echo) as {
    message: string
    ['invalid']: boolean
    ['formatBoth']: boolean
    formatSide: 'left' | 'right' | null
    formatLabel: string
    dismissSides: ('left' | 'right')[]
  } | null
  if (!told) return null
  return {
    message: told.message,
    isInvalid: told.invalid,
    canFormatBoth: told.formatBoth,
    formatSide: told.formatSide,
    formatLabel: told.formatLabel,
    dismissSides: told.dismissSides
  }
}
