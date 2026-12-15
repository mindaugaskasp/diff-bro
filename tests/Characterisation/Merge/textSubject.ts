// The one file that knows where the window's pure side of a merge lives: a
// conflicted file read into regions, the two sides rebuilt from its markers,
// where a region sits in each pane, and the arithmetic of the view. The
// suites beside it are frozen through the conversion; only these bindings
// move.
import type { ParsedConflicts } from '../../../src/Modules/Merge/Domain/ConflictText/ConflictSegment'
import { dividerAt as moduleDividerAt } from '../../../src/Modules/Merge/Domain/Pane/dividerAt'
import { gridColumns as moduleGridColumns } from '../../../src/Modules/Merge/Domain/Pane/gridColumns'
import { lineColumns } from '../../../src/Modules/Merge/Domain/Region/lineColumns'
import { lineOf as moduleLineOf } from '../../../src/Modules/Merge/Domain/Pane/lineOf'
import { linesFor } from '../../../src/Modules/Merge/Domain/Region/linesFor'
import { openingSpans as moduleOpeningSpans } from '../../../src/Modules/Merge/Domain/ConflictText/openingSpans'
import { parsedConflicts } from '../../../src/Modules/Merge/Domain/ConflictText/parsedConflicts'
import { readableSplit as moduleReadableSplit } from '../../../src/Modules/Merge/Domain/Pane/readableSplit'
import { sidesFromConflicts } from '../../../src/Modules/Merge/Domain/ConflictText/sidesFromConflicts'
import { sideSpans as moduleSideSpans } from '../../../src/Modules/Merge/Domain/Pane/sideSpans'
import { stepOfKey } from '../../../src/Modules/Merge/Domain/Region/stepOfKey'
import { takeButtons as moduleTakeButtons } from '../../../src/Modules/Merge/Domain/Pane/takeButtons'
import { touchedRegions as moduleTouchedRegions } from '../../../src/Modules/Merge/Domain/Region/touchedRegions'
import { withoutProseConflicts } from '../../../src/Modules/Merge/Domain/ConflictText/withoutProseConflicts'
import { wordTints as moduleWordTints } from '../../../src/Modules/Merge/Domain/Region/wordTints'

// ── a conflicted file, read ──────────────────────────────────────────────────

// A run of text both sides agree on, or a place where they do not.
type Segment =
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

type ModuleSegment = ParsedConflicts['segments'][number]

function segmentOf(segment: ModuleSegment): Segment {
  if (segment.kind === 'stable') return { kind: 'stable', lines: [...segment.lines] }
  const { startLine, endLine, oursLabel, theirsLabel, ours, theirs, ancestor } = segment
  const place = { startLine, endLine, oursLabel, theirsLabel }
  const sides = { ours: [...ours], theirs: [...theirs], ancestor: ancestor ? [...ancestor] : null }
  return { kind: 'conflict', ...place, ...sides }
}

function parsedOf(read: ParsedConflicts | null): Parsed | null {
  return read === null ? null : { segments: read.segments.map(segmentOf), read }
}

const moduleParse = (parsed: Parsed | null): ParsedConflicts | null =>
  (parsed?.read ?? null) as ParsedConflicts | null

// Null when the file's markers do not close.
export function parsedFile(text: unknown): Parsed | null {
  return parsedOf(parsedConflicts(text as string | null | undefined))
}

// The same with marker-shaped prose put back as text: a block one of the
// pristine sides already holds was never a conflict.
export function withoutProse(
  parsed: Parsed | null,
  text: unknown,
  sides?: { ours?: string; theirs?: string } | null
): Parsed | null {
  const written = text as string | null | undefined
  return parsedOf(withoutProseConflicts(moduleParse(parsed), written, sides ?? undefined))
}

export function regionCount(parsed: Parsed | null): number {
  return (parsed?.segments ?? []).filter((segment) => segment.kind === 'conflict').length
}

// ── the sides, rebuilt from the markers ──────────────────────────────────────

export function sidesOf(parsed: Parsed | null): { ours: string; theirs: string } {
  return sidesFromConflicts(moduleParse(parsed))
}

// Where each region sits in the result the view opens with: its first line,
// and how many lines our side has there.
export interface Span {
  readonly line: number
  readonly count: number
}

export function openingSpans(parsed: Parsed | null): Span[] {
  return moduleOpeningSpans(moduleParse(parsed))
}

// A region as the view holds it: what each side has in its place.
export interface Region {
  readonly ours: string[]
  readonly theirs: string[]
}

// What an answer puts in a region's place, or null for no answer at all.
export function linesOf(region: Region, choice: unknown): string[] | null {
  return linesFor(region, choice)
}

// ── what differs inside a line ───────────────────────────────────────────────

// Where two lines stop agreeing: a from-to column pair on each, or null.
export function columnsOf(
  ours: string,
  theirs: string
): { ours: number[]; theirs: number[] } | null {
  return lineColumns(ours, theirs)
}

export interface WordTint {
  readonly row: number
  readonly span: number[]
}

export function wordTints(region: Region | null): { ours: WordTint[]; theirs: WordTint[] } {
  return moduleWordTints(region)
}

// ── where a region sits in a side pane ───────────────────────────────────────

// The line where some lines next occur in a text, at or after a line; or null.
export function lineOf(text: string, lines: readonly string[], from?: number): number | null {
  return from === undefined ? moduleLineOf(text, lines) : moduleLineOf(text, lines, from)
}

export function sideSpans(
  text: string,
  regions: readonly Region[],
  side: 'ours' | 'theirs'
): (Span | null)[] {
  return moduleSideSpans(text, regions, side)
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

export function takeButtons(viewport: Viewport): TakeButton[] {
  return moduleTakeButtons(viewport)
}

// ── which regions were typed in ──────────────────────────────────────────────

export function touchedRegions(
  resolved: readonly boolean[],
  current: readonly string[],
  settled: readonly string[]
): number[] {
  const regions = resolved.map((isResolved) => ({ isResolved }))
  return moduleTouchedRegions(regions, current, settled)
}

// ── the keyboard and the panes' widths ───────────────────────────────────────

export type Key = { readonly key: string } & Partial<
  Record<'shiftKey' | 'ctrlKey' | 'metaKey' | 'altKey', boolean>
>

// Which way a key steps through the regions: 1, -1, or 0 for any other key.
export function stepOf(key: Key): number {
  return stepOfKey(key)
}

// A divider's place inside the pair of panes it separates.
export function dividerAt(pair: number, place: number): number {
  return moduleDividerAt(pair, place)
}

// Three readable panes out of any two fractions.
export function readableSplit(ours: number, merged: number): { ours: number; merged: number } {
  return moduleReadableSplit(ours, merged)
}

export function gridColumns(ours: number, merged: number): string {
  return moduleGridColumns(ours, merged)
}
