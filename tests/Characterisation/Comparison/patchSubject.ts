// The one file that knows where a comparison is written out and routed:
// the unified diff and applying one, the HTML page of a comparison, the
// text of each side, where an opened file goes, and the banner offering to
// format. The suite beside it is frozen through the conversion; only these
// bindings move.
import {
  type AppliedPatch,
  applyUnifiedDiff
} from '../../../src/Modules/Comparison/Domain/Patch/applyUnifiedDiff'
import {
  type ComparedState,
  type SideFile,
  comparedSides as moduleSides
} from '../../../src/Modules/Comparison/Domain/Side/comparedSides'
import { copyableSide as moduleCopyable } from '../../../src/Modules/Comparison/Domain/Side/copyableSide'
import type { DiffLine } from '../../../src/Modules/Comparison/Domain/Patch/DiffLine'
import { diffLines } from '../../../src/Modules/Comparison/Domain/Patch/diffLines'
import { diffToHtml } from '../../../src/Modules/Comparison/Domain/Patch/diffToHtml'
import { isCopyableSide as moduleIsCopyable } from '../../../src/Modules/Comparison/Domain/Side/isCopyableSide'
import { MAX_DIFF_LINES as MODULE_MAX_LINES } from '../../../src/Modules/Comparison/Domain/Patch/maxDiffLines'
import { mergeFormatBanner } from '../../../src/Modules/Comparison/Domain/FormatHint/mergeFormatBanner'
import {
  type OpenTarget,
  openWithTarget as moduleTarget
} from '../../../src/Modules/Comparison/Domain/Opening/openWithTarget'
import {
  type DroppedFiles,
  shouldOpenDropAsSnippet as moduleShouldOpen
} from '../../../src/Modules/Comparison/Domain/Opening/shouldOpenDropAsSnippet'
import { toUnifiedDiff } from '../../../src/Modules/Comparison/Domain/Patch/toUnifiedDiff'
import type { FormatBanner } from '../../../src/Modules/Comparison/Domain/FormatHint/FormatBanner'
import type { FormatHint } from '../../../src/Modules/Comparison/Domain/FormatHint/FormatHint'

export type { DiffLine, FormatBanner, FormatHint, OpenTarget, SideFile }
export type Applied = AppliedPatch
export type Compared = ComparedState
export type Drop = DroppedFiles

// ── the unified diff ─────────────────────────────────────────────────────────

export const MAX_DIFF_LINES: number = MODULE_MAX_LINES

// Every line of both sides, aligned; 'too-large' past the guard.
export function alignedLines(left: string, right: string): DiffLine[] | string {
  const told = diffLines(left, right)
  return told.ok ? told.value : told.error
}

// The patch git would apply; empty for two identical sides.
export function unifiedPatch(
  ...[left, right, labels]: [string, string, { leftLabel?: string; rightLabel?: string }?]
): string {
  const told =
    labels === undefined ? toUnifiedDiff(left, right) : toUnifiedDiff(left, right, labels)
  return told.ok ? told.value : told.error
}

export function appliedPatch(text: string, patch: string): Applied | string {
  const told = applyUnifiedDiff(text, patch)
  return told.ok ? told.value : told.error
}

// ── the HTML page of a comparison ────────────────────────────────────────────

export function diffHtml(
  ...[left, right, names]: [string, string, { leftName?: string; rightName?: string }?]
): string {
  const told = names === undefined ? diffToHtml(left, right) : diffToHtml(left, right, names)
  return told.ok ? told.value : told.error
}

// ── the text of each side ────────────────────────────────────────────────────

export const comparedSides = (compared: Compared): [SideFile, SideFile] => moduleSides(compared)
export const isCopyableSide = (file: unknown): boolean => moduleIsCopyable(file)
export const copyableSide = (
  compared: Compared,
  side: 'left' | 'right'
): { name: string; content: string } | null => moduleCopyable(compared, side)

// ── where an opened file goes ────────────────────────────────────────────────

export const openWithTarget = (tab: {
  isOpenWithTab: boolean | null
  hasLeft: boolean
  hasRight: boolean
}): OpenTarget => moduleTarget({ ...tab, isOpenWithTab: tab.isOpenWithTab === true })

export const shouldOpenDropAsSnippet = (drop: Drop): boolean => moduleShouldOpen(drop)

// ── the banner offering to format ────────────────────────────────────────────

// A translator that shows what it was asked: the key and what it was given.
function echo(key: string, named?: Readonly<Record<string, unknown>>): string {
  if (!named) return key
  const given = Object.entries(named).map(([name, held]) => `${name}=${String(held)}`)
  return `${key}(${given.join(',')})`
}

export const formatBanner = (
  left: FormatHint | null,
  right: FormatHint | null
): FormatBanner | null => mergeFormatBanner(left, right, echo)
