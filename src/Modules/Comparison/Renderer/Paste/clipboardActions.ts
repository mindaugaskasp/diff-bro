import { sideName } from '../../Domain/Side/sideName'
import type { SideName } from '../ComparisonStore/ComparisonState'
import type { ClipboardActions, ComparisonSelf } from '../ComparisonStore/ComparisonStore'
import type { LoadedSide } from '../ComparisonStore/LoadedSide'

// A pasted side has no path, so it is never read again from disk.
const pastedSide = (side: SideName, text: string): LoadedSide => ({
  path: null,
  name: sideName(side),
  content: text
})

// The empty side of a loaded comparison, or null where both are full.
const emptySide = (self: ComparisonSelf): SideName | null => {
  if (self.isReady()) return null
  return self.left ? 'right' : 'left'
}

// The empty input, or null where both hold typed text or a dropped file.
function emptyInput(self: ComparisonSelf): 'pasteLeft' | 'pasteRight' | null {
  if (self.pasteLeft === '' && self.pasteLeftFile === null) return 'pasteLeft'
  return self.pasteRight === '' && self.pasteRightFile === null ? 'pasteRight' : null
}

// A loaded comparison takes the text on its empty side, for a comparison
// at once.
function isPlacedOnSide(self: ComparisonSelf, text: string): boolean {
  const side = emptySide(self)
  if (side) Object.assign(self, { [side]: pastedSide(side, text), diffSaved: false })
  return side !== null
}

// Otherwise it fills the first empty input.
function isPlacedInInput(self: ComparisonSelf, text: string): boolean {
  Object.assign(self, { mode: 'paste' })
  const input = emptyInput(self)
  if (input) Object.assign(self, { [input]: text })
  return input !== null
}

type Pasting = Pick<ClipboardActions, 'pasteText' | 'overwriteLeft'>

function pasting(): Pasting & ThisType<ComparisonSelf> {
  return {
    // Text never goes into the inputs of a loaded comparison, which would
    // orphan the file.
    pasteText(text): 'placed' | 'full' {
      const hasFiles = this.mode === 'files' && (this.left !== null || this.right !== null)
      const isPlaced = hasFiles ? isPlacedOnSide(this, text) : isPlacedInInput(this, text)
      return isPlaced ? 'placed' : 'full'
    },
    // Both places were full and the person agreed: the text takes the
    // left, in whichever mode, and the right stays.
    overwriteLeft(text): void {
      if (this.mode !== 'files') {
        this.pasteLeft = text
        return
      }
      this.left = pastedSide('left', text)
      this.diffSaved = false
    }
  }
}

// What the clipboard's text does to the comparison, and the refusal of
// the command line with the files it covers.
export function clipboardActions(): ClipboardActions & ThisType<ComparisonSelf> {
  return {
    ...pasting(),
    blockFiles(blockedFiles, message): void {
      this.blockedFiles = [...blockedFiles]
      this.cliBlocked = message
    }
  }
}
