import { t } from '../../../../Shared/Ui/Locale/t'
import { sideName } from '../../Domain/Side/sideName'
import type { SideName } from '../ComparisonStore/ComparisonState'
import type { ComparisonSelf, PasteActions } from '../ComparisonStore/ComparisonStore'
import { isSemanticPair } from '../Opening/isSemanticPair'
import type { ComparisonStorePorts } from '../ComparisonStore/ComparisonStorePorts'
import type { LoadedSide } from '../ComparisonStore/LoadedSide'
import type { PasteFile } from '../ComparisonStore/PasteFile'

const slotOf = (side: SideName): 'pasteLeftFile' | 'pasteRightFile' =>
  side === 'left' ? 'pasteLeftFile' : 'pasteRightFile'

// Why a file cannot be pasted against, as a key, or null where it can.
function pasteRefusalKey(file: LoadedSide): string | null {
  if (file.error === 'binary') return 'diffNotices.binaryFile'
  if (file.kind === 'spreadsheet') return 'diffNotices.spreadsheetInPaste'
  return file.kind === 'streamed' ? 'diffNotices.tooLargeToPaste' : null
}

function carriedSide(file: PasteFile): LoadedSide {
  const fields = Object.entries(file).filter(([field]) => field !== 'isCarried')
  return { ...Object.fromEntries(fields), name: file.name }
}

// A pasted side is the file carried over or dropped on it, which brings its
// own name, or what was typed, under the name given for that side.
function pastedSide(self: ComparisonSelf, side: SideName): LoadedSide {
  const [file, typed, given] =
    side === 'left'
      ? [self.pasteLeftFile, self.pasteLeft, self.pasteLeftName]
      : [self.pasteRightFile, self.pasteRight, self.pasteRightName]
  if (file?.isCarried === true) return carriedSide(file)
  if (file) return { path: null, name: file.name, content: file.content }
  return { path: null, name: sideName(side, given), content: typed }
}

const EMPTY_INPUTS = {
  pasteLeft: '',
  pasteRight: '',
  pasteLeftName: '',
  pasteRightName: '',
  pasteLeftFile: null,
  pasteRightFile: null
} as const

// The one side loaded while the other waits, or null.
function loneSideOf(self: ComparisonSelf): SideName | null {
  if (self.left !== null && self.right === null) return 'left'
  if (self.right !== null && self.left === null) return 'right'
  return null
}

type Comparing = Pick<PasteActions, 'comparePasted' | 'compareWithText' | 'togglePasteMode'>
type Slotting = Omit<PasteActions, keyof Comparing>

function comparing(): Comparing & ThisType<ComparisonSelf> {
  return {
    comparePasted(): void {
      this.left = pastedSide(this, 'left')
      this.right = pastedSide(this, 'right')
      this.mode = 'files'
      this.diffSaved = false
      this.semanticView = isSemanticPair(this)
    },
    compareWithText(): void {
      const side = loneSideOf(this)
      const loaded = side === null ? null : this[side]
      if (side === null || loaded === null) return
      const refusal = pasteRefusalKey(loaded)
      if (refusal !== null) {
        this.showNotice(t(refusal, { name: loaded.name }))
        return
      }
      Object.assign(this, EMPTY_INPUTS)
      this[slotOf(side)] = { ...loaded, isCarried: true }
      this.mode = 'paste'
    },
    togglePasteMode(): void {
      this.mode = this.mode === 'paste' ? 'files' : 'paste'
    }
  }
}

function slotting(ports: ComparisonStorePorts): Slotting & ThisType<ComparisonSelf> {
  return {
    // The path is kept, so that the file is followed on disk as a loaded
    // side is.
    receivePasteFile(side, file): void {
      if (!file) return
      const refusal = pasteRefusalKey(file)
      if (refusal !== null) this.showNotice(t(refusal, { name: file.name }))
      if (refusal !== null || file.error !== undefined) return
      this[slotOf(side)] = { name: file.name, content: file.content, path: file.path ?? null }
    },
    async pastePickFile(side): Promise<void> {
      this.receivePasteFile(side, await ports.files.pick(side))
    },
    clearPasteFile(side): void {
      this[slotOf(side)] = null
    }
  }
}

export function pasteActions(ports: ComparisonStorePorts): PasteActions & ThisType<ComparisonSelf> {
  return { ...comparing(), ...slotting(ports) }
}
