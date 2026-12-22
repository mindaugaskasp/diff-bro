import { t } from '../../../../Shared/Ui/Locale/t'
import { copyableSide } from '../../Domain/Side/copyableSide'
import type { ComparisonSelf } from '../ComparisonStore/ComparisonStore'
import { patchFileOf } from './patchFileOf'
import type { ComparisonStorePorts } from '../ComparisonStore/ComparisonStorePorts'
import type { OutletActions } from '../ComparisonStore/OutletActions'

type Patches = Pick<OutletActions, 'copyDiff' | 'copyDiffAsFile'>
type Sides = Pick<OutletActions, 'copySide'>

function patchCopying(ports: ComparisonStorePorts): Patches & ThisType<ComparisonSelf> {
  return {
    async copyDiff(): Promise<void> {
      const file = patchFileOf(this, ports)
      if (!file.ok) {
        this.showNotice(file.error)
        return
      }
      const { ok: isCopied } = await ports.outlet.copyText(file.value.content)
      const copied = isCopied ? t('diffNotices.unifiedDiffCopiedToClipboard') : null
      this.showNotice(copied ?? t('diffNotices.couldNotCopyTheDiff'))
    },
    // A patch file, for where a file is wanted and not characters.
    async copyDiffAsFile(): Promise<void> {
      const file = patchFileOf(this, ports)
      if (!file.ok) {
        this.showNotice(file.error)
        return
      }
      const name = await ports.outlet.copyFile(file.value.name, file.value.content)
      const copied = name === null ? null : t('diffNotices.copiedAsFile', { name })
      this.showNotice(copied ?? t('diffNotices.couldNotCopyThatAs'))
    }
  }
}

function sideCopying(ports: ComparisonStorePorts): Sides & ThisType<ComparisonSelf> {
  return {
    // One side as it is, and not the patch. A side with no text is passed
    // over without a word.
    async copySide(side): Promise<void> {
      const file = copyableSide(this, side)
      if (!file) return
      const { ok: isCopied } = await ports.outlet.copyText(file.content)
      const copied = isCopied ? t('diffNotices.sideCopied', { name: file.name }) : null
      this.showNotice(copied ?? t('diffNotices.couldNotCopyTheSide'))
    }
  }
}

// Everything that puts the comparison on the clipboard, which main
// writes.
export function copyActions(
  ports: ComparisonStorePorts
): Patches & Sides & ThisType<ComparisonSelf> {
  return { ...patchCopying(ports), ...sideCopying(ports) }
}
