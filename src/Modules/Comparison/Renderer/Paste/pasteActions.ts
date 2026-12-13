import { t } from '../../../../Shared/Ui/Locale/t'
import { sideName } from '../../Domain/Side/sideName'
import type { ComparisonStorePorts } from '../ComparisonStore/ComparisonPorts'
import type { LoadedSide, SideName } from '../ComparisonStore/ComparisonState'
import type { ComparisonSelf, PasteActions } from '../ComparisonStore/ComparisonStore'
import { isSemanticPair } from '../Opening/isSemanticPair'

const slotOf = (side: SideName): 'pasteLeftFile' | 'pasteRightFile' =>
  side === 'left' ? 'pasteLeftFile' : 'pasteRightFile'

// Why a file cannot be pasted against, as a key, or null where it can.
function pasteRefusalKey(file: LoadedSide): string | null {
  if (file.error === 'binary') return 'diffNotices.binaryFile'
  if (file.kind === 'spreadsheet') return 'diffNotices.spreadsheetInPaste'
  return file.kind === 'streamed' ? 'diffNotices.tooLargeToPaste' : null
}

// A pasted side is the file dropped on it, which brings its own name, or
// what was typed, under the name given for that side.
function pastedSide(self: ComparisonSelf, side: SideName): LoadedSide {
  const [file, typed, given] =
    side === 'left'
      ? [self.pasteLeftFile, self.pasteLeft, self.pasteLeftName]
      : [self.pasteRightFile, self.pasteRight, self.pasteRightName]
  if (file) return { path: null, name: file.name, content: file.content }
  return { path: null, name: sideName(side, given), content: typed }
}

export function pasteActions(ports: ComparisonStorePorts): PasteActions & ThisType<ComparisonSelf> {
  return {
    comparePasted(): void {
      this.left = pastedSide(this, 'left')
      this.right = pastedSide(this, 'right')
      this.mode = 'files'
      this.diffSaved = false
      this.semanticView = isSemanticPair(this)
    },
    togglePasteMode(): void {
      this.mode = this.mode === 'paste' ? 'files' : 'paste'
    },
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
