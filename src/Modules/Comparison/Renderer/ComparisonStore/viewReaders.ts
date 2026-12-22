import { t } from '../../../../Shared/Ui/Locale/t'
import type { ComparisonView } from '../../Domain/ViewOption/ComparisonView'
import { isMermaid } from '../../Domain/Diagram/isMermaid'
import type { Lock } from '../../Domain/Lockfile/Lock'
import { mergeFormatBanner } from '../../Domain/FormatHint/mergeFormatBanner'
import type { ComparisonSelf, ViewReaders } from './ComparisonStore'
import type { Comparable } from '../../Domain/Adapter/Comparable'
import type { FormatBanner } from '../../Domain/FormatHint/FormatBanner'
import type { FormatHint } from '../../Domain/FormatHint/FormatHint'
import type { StructureDiff } from '../../Domain/Structure/StructureDiff'
import type { ComparisonStorePorts } from './ComparisonStorePorts'
import type { LoadedSide } from './LoadedSide'

type Offers = Pick<ViewReaders, 'structuredFormat' | 'delimitedFormat' | 'canCompareStructure'> &
  Pick<ViewReaders, 'canCompareDiagram' | 'canCompareDeps' | 'lockPair'>
type Routes = Pick<ViewReaders, 'structureLabelKey' | 'structureDiff' | 'semanticKind'> &
  Pick<ViewReaders, 'comparableKind'>
type Grids = Pick<ViewReaders, 'gridSheets' | 'view'>
type Hints = Pick<ViewReaders, 'leftFormatHint' | 'rightFormatHint' | 'formatBanner'>
type Sheets = ReturnType<ViewReaders['gridSheets']>

// Both sides, where each holds content to read as data.
function textPair(self: ComparisonSelf): [LoadedSide, LoadedSide] | null {
  const { left, right } = self
  if (!left || !right) return null
  return left.content === undefined || right.content === undefined ? null : [left, right]
}

function offerReaders(ports: ComparisonStorePorts): Offers & ThisType<ComparisonSelf> {
  return {
    structuredFormat(): string | null {
      const pair = textPair(this)
      return pair && ports.semantics.structuredFormat(...pair)
    },
    // The delimiter both sides parse by: the same toggle, as a grid.
    delimitedFormat(): string | null {
      const pair = textPair(this)
      return pair && ports.semantics.delimiter(...pair)
    },
    canCompareStructure(): boolean {
      return this.structuredFormat() !== null || Boolean(this.delimitedFormat())
    },
    // Both sides are diagrams, so they compare as pictures: as text, a
    // stage put in re-indents every line after it.
    canCompareDiagram(): boolean {
      return isMermaid(this.left?.content) && isMermaid(this.right?.content)
    },
    canCompareDeps(): boolean {
      return this.lockPair() !== null
    },
    lockPair(): { left: Lock; right: Lock } | null {
      return ports.semantics.lockPair(this.left, this.right)
    }
  }
}

const isDelimited = (self: ComparisonSelf): boolean => Boolean(self.delimitedFormat())

// Dependencies outrank the tree: a lockfile is JSON too, and a tree of
// hundreds of keys is not what it was opened for.
function semanticKindOf(self: ComparisonSelf): string | null {
  if (!self.semanticView) return null
  if (self.canCompareDiagram()) return 'diagram'
  if (self.canCompareDeps()) return 'deps'
  if (isDelimited(self)) return 'spreadsheet'
  return self.canCompareStructure() ? 'tree' : null
}

// What the toggle calls itself, as a key.
function labelKeyOf(self: ComparisonSelf): string {
  if (self.canCompareDiagram()) return 'appToolbar.structureDiagram'
  if (self.canCompareDeps()) return 'appToolbar.structureDeps'
  return isDelimited(self) ? 'appToolbar.structureGrid' : 'appToolbar.structure'
}

function routeReaders(ports: ComparisonStorePorts): Routes & ThisType<ComparisonSelf> {
  const kindOf = (file: LoadedSide | null): string | null =>
    file ? ports.adapters.kindOf(file) : null
  return {
    structureLabelKey(): string {
      return labelKeyOf(this)
    },
    structureDiff(): StructureDiff | null {
      const { left, right } = this
      if (!left || !right) return null
      return ports.semantics.structureDiff(left, right, this.structuredFormat())
    },
    semanticKind(): string | null {
      return semanticKindOf(this)
    },
    // Text where nothing is loaded; streamed wins over what the other side
    // is, because a file too large to hold has no content to compare.
    comparableKind(): string {
      const kinds = [kindOf(this.left), kindOf(this.right)]
      const loaded = kinds.includes('streamed') ? 'streamed' : (kinds.find(Boolean) ?? 'text')
      return semanticKindOf(this) ?? loaded
    }
  }
}

function sheetsOf(comparable: Comparable | null): unknown[] {
  const sheets: unknown = comparable?.['sheets']
  return Array.isArray(sheets) ? sheets : []
}

function gridReaders(ports: ComparisonStorePorts): Grids & ThisType<ComparisonSelf> {
  return {
    // The two grids the grid viewer compares: of a workbook, or of
    // delimited text asked for as a grid.
    gridSheets(): Sheets {
      const delimiter = this.semanticView ? (this.delimitedFormat() ?? '') : ''
      if (delimiter === '') {
        return { left: sheetsOf(this.leftComparable()), right: sheetsOf(this.rightComparable()) }
      }
      const { gridOf } = ports.semantics
      return { left: gridOf(this.left, delimiter), right: gridOf(this.right, delimiter) }
    },
    view(): ComparisonView {
      const kind = this.comparableKind()
      const isSideBySide = this.renderSideBySide
      return { isReady: this.isReady(), mode: this.mode, comparableKind: kind, isSideBySide }
    }
  }
}

function hintReaders(ports: ComparisonStorePorts): Hints & ThisType<ComparisonSelf> {
  return {
    leftFormatHint(): FormatHint | null {
      return ports.formatter.hintOf(this.left, this.dismissedFormatHint.left)
    },
    rightFormatHint(): FormatHint | null {
      return ports.formatter.hintOf(this.right, this.dismissedFormatHint.right)
    },
    // One banner for both sides, or none.
    formatBanner(): FormatBanner | null {
      return mergeFormatBanner(this.leftFormatHint(), this.rightFormatHint(), t)
    }
  }
}

export function viewReaders(ports: ComparisonStorePorts): ViewReaders & ThisType<ComparisonSelf> {
  return {
    ...offerReaders(ports),
    ...routeReaders(ports),
    ...gridReaders(ports),
    ...hintReaders(ports)
  }
}
