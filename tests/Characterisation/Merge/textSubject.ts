// The one file that knows where the window's pure side of a merge lives: a
// conflicted file read into regions and composed back, the two sides rebuilt
// from its markers, where a region sits in each pane, and the arithmetic of
// the view. The suites beside it are frozen through the conversion; only
// these bindings move.
import { findLines, gutterAnchors } from '../../../src/renderer/src/features/merge/mergeGutter.js'
import { takeButtons as legacyTakeButtons } from '../../../src/renderer/src/features/merge/mergeTakeOverlay.js'
import { lineSpans, wordSpans } from '../../../src/renderer/src/features/merge/mergeWords.js'
import { touchedIndexes } from '../../../src/renderer/src/features/merge/mergeEdits.js'
import {
  initialRanges,
  linesFor,
  sidesFromConflicts
} from '../../../src/renderer/src/features/merge/threeWay.js'
import { stepFromKey } from '../../../src/renderer/src/features/merge/useMergeKeys.js'
import {
  normalise,
  paneColumns,
  splitAt
} from '../../../src/renderer/src/features/merge/useMergePaneSizes.js'
import {
  parseConflicts,
  withoutProseConflicts
} from '../../../src/renderer/src/utils/mergeConflicts.js'

type Loose = (...given: readonly unknown[]) => unknown

// ── a conflicted file, read ──────────────────────────────────────────────────

// A run of text both sides agree on, or a place where they do not.
export type Segment =
  | { readonly kind: 'stable'; readonly lines: string[] }
  | {
      readonly kind: 'conflict'
      readonly startLine: number
      readonly endLine: number
      readonly oursLabel: string
      readonly theirsLabel: string
      readonly ours: string[]
      readonly theirs: string[]
      readonly ancestor: string[] | null
    }

// The file as it was read. What it is made of stays the subject's.
export interface Parsed {
  readonly segments: Segment[]
  readonly read: unknown
}

interface LegacySegment {
  type: string
  lines: string[]
  startLine: number
  endLine: number
  oursLabel: string
  theirsLabel: string
  ours: string[]
  theirs: string[]
  ['base']: string[] | null
}

function segmentOf(segment: LegacySegment): Segment {
  if (segment.type === 'stable') return { kind: 'stable', lines: segment.lines }
  const { startLine, endLine, oursLabel, theirsLabel, ours, theirs } = segment
  const place = { startLine, endLine, oursLabel, theirsLabel }
  return { kind: 'conflict', ...place, ours, theirs, ancestor: segment.base }
}

function parsedOf(read: unknown): Parsed | null {
  if (read === null) return null
  const { segments } = read as { segments: LegacySegment[] }
  return { segments: segments.map(segmentOf), read }
}

// Null when the file's markers do not close.
export function parsedFile(text: unknown): Parsed | null {
  return parsedOf((parseConflicts as Loose)(text))
}

// The same with marker-shaped prose put back as text: a block one of the
// pristine sides already holds was never a conflict.
export function withoutProse(
  parsed: Parsed | null,
  text: unknown,
  sides?: { ours?: string; theirs?: string } | null
): Parsed | null {
  return parsedOf((withoutProseConflicts as Loose)(parsed?.read ?? null, text, sides))
}

export function regionCount(parsed: Parsed | null): number {
  return (parsed?.segments ?? []).filter((segment) => segment.kind === 'conflict').length
}

// ── the sides, rebuilt from the markers ──────────────────────────────────────

export function sidesOf(parsed: Parsed | null): { ours: string; theirs: string } {
  return (sidesFromConflicts as Loose)(parsed?.read ?? null) as { ours: string; theirs: string }
}

// Where each region sits in the result the view opens with: its first line,
// and how many lines our side has there.
export interface Span {
  readonly line: number
  readonly count: number
}

export function openingSpans(parsed: Parsed | null): Span[] {
  return (initialRanges as Loose)(parsed?.read ?? null) as Span[]
}

// A region as the view holds it: what each side has in its place.
export interface Region {
  readonly ours: string[]
  readonly theirs: string[]
}

// What an answer puts in a region's place, or null for no answer at all.
export function linesOf(region: Region, choice: unknown): string[] | null {
  return (linesFor as Loose)(region, choice) as string[] | null
}

// ── what differs inside a line ───────────────────────────────────────────────

// Where two lines stop agreeing: a from-to column pair on each, or null.
export function columnsOf(
  ours: string,
  theirs: string
): { ours: number[]; theirs: number[] } | null {
  return lineSpans(ours, theirs)
}

export interface WordTint {
  readonly row: number
  readonly span: number[]
}

export function wordTints(region: Region | null): { ours: WordTint[]; theirs: WordTint[] } {
  return (wordSpans as Loose)(region) as { ours: WordTint[]; theirs: WordTint[] }
}

// ── where a region sits in a side pane ───────────────────────────────────────

// The line where some lines next occur in a text, at or after a line; or null.
export function lineOf(text: string, lines: readonly string[], from?: number): number | null {
  const found =
    from === undefined ? findLines(text, lines) : (findLines as Loose)(text, lines, from)
  return found as number | null
}

export function sideSpans(
  text: string,
  regions: readonly Region[],
  side: 'ours' | 'theirs'
): (Span | null)[] {
  return gutterAnchors(text, regions, side)
}

// ── the take buttons over a pane ─────────────────────────────────────────────

export interface TakeButton {
  readonly index: number
  readonly top: number
  readonly isDim: boolean
}

export interface Viewport {
  readonly spans: readonly (Span | null)[] | null
  readonly topOf: (line: number) => number
  readonly scrollTop: number
  readonly height: number
  readonly current: number
}

export function takeButtons({ spans, ...view }: Viewport): TakeButton[] {
  const buttons = (legacyTakeButtons as Loose)({ ...view, anchors: spans }) as Record<
    string,
    unknown
  >[]
  return buttons.map((button) => ({
    index: button['index'] as number,
    top: button['top'] as number,
    isDim: button['dim'] === true
  }))
}

// ── which regions were typed in ──────────────────────────────────────────────

export function touchedRegions(
  resolved: readonly boolean[],
  current: readonly string[],
  settled: readonly string[]
): number[] {
  const regions = resolved.map((isResolved) => ({ resolved: isResolved }))
  return touchedIndexes(regions, current, settled)
}

// ── the keyboard and the panes' widths ───────────────────────────────────────

export type Key = { readonly key: string } & Partial<
  Record<'shiftKey' | 'ctrlKey' | 'metaKey' | 'altKey', boolean>
>

// Which way a key steps through the regions: 1, -1, or 0 for any other key.
export function stepOf(key: Key): number {
  return stepFromKey(key)
}

// A divider's place inside the pair of panes it separates.
export function dividerAt(pair: number, place: number): number {
  return splitAt(pair, place)
}

// Three readable panes out of any two fractions.
export function readableSplit(ours: number, merged: number): { ours: number; merged: number } {
  const split = normalise(ours, merged) as Record<string, number>
  return { ours: split['ours'] ?? 0, merged: split['result'] ?? 0 }
}

export function gridColumns(ours: number, merged: number): string {
  return paneColumns(ours, merged)
}
