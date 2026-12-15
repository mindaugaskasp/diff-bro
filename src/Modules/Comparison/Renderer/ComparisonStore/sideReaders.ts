import type { Comparable } from '../../Domain/Adapter/ComparisonAdapter'
import type { ComparisonStorePorts } from './ComparisonPorts'
import type { LoadedSide } from './ComparisonState'
import type { ComparisonSelf, SideReaders } from './ComparisonStore'
import { hasPasted } from './hasPasted'

type Loaded = Pick<SideReaders, 'isReady' | 'hasActive' | 'isIdentical' | 'canComparePasted'>

const isFilled = (file: LoadedSide | null, typed: string): boolean => file !== null || typed !== ''
type Saved = Pick<SideReaders, 'canSave' | 'hasUnsavedWork' | 'isSavedDiff'>
type Kinds = Omit<SideReaders, keyof Loaded | keyof Saved>

function loadedReaders(): Loaded & ThisType<ComparisonSelf> {
  return {
    isReady(): boolean {
      return this.left !== null && this.right !== null
    },
    hasActive(): boolean {
      if (this.mode === 'paste') return hasPasted(this)
      return this.left !== null || this.right !== null
    },
    isIdentical(): boolean {
      return this.isReady() && this.stats?.additions === 0 && this.stats.deletions === 0
    },
    canComparePasted(): boolean {
      return (
        isFilled(this.pasteLeftFile, this.pasteLeft) &&
        isFilled(this.pasteRightFile, this.pasteRight)
      )
    }
  }
}

function savedReaders(): Saved & ThisType<ComparisonSelf> {
  return {
    // Saving keeps its own sealed copy of both sides, which a file too
    // large to hold cannot give.
    canSave(): boolean {
      if (this.isStreamed()) return false
      return this.mode === 'paste' ? hasPasted(this) : this.isReady()
    },
    hasUnsavedWork(): boolean {
      return this.canSave() && !this.diffSaved
    },
    isSavedDiff(): boolean {
      return this.hasActive() && this.diffSaved
    }
  }
}

function kindReaders(ports: ComparisonStorePorts): Kinds & ThisType<ComparisonSelf> {
  const isGrid = (file: ComparisonSelf['left']): boolean =>
    file !== null && ports.adapters.kindOf(file) === 'spreadsheet'
  return {
    leftComparable(): Comparable | null {
      return this.left ? ports.adapters.comparableOf(this.left) : null
    },
    rightComparable(): Comparable | null {
      return this.right ? ports.adapters.comparableOf(this.right) : null
    },
    isSpreadsheet(): boolean {
      return isGrid(this.left) || isGrid(this.right)
    },
    isStreamed(): boolean {
      return this.comparableKind() === 'streamed'
    },
    // A streamed side is read back off disk by its path, so it compares
    // only with another file on disk, never with pasted text.
    isStreamedPairReady(): boolean {
      return Boolean(this.left?.path) && Boolean(this.right?.path)
    }
  }
}

export function sideReaders(ports: ComparisonStorePorts): SideReaders & ThisType<ComparisonSelf> {
  return { ...loadedReaders(), ...savedReaders(), ...kindReaders(ports) }
}
