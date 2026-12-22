import { t } from '../../../../Shared/Ui/Locale/t'
import { shouldRestoreSemantic } from '../../Domain/ViewOption/shouldRestoreSemantic'
import type { ComparisonSelf, KeepActions } from './ComparisonStore'
import { restoredState } from './restoredState'
import type { ComparisonSnapshot } from './ComparisonSnapshot'

type Marking = Pick<KeepActions, 'markSaved' | 'markUnsaved' | 'swap' | 'clear'>
type Finishing = Pick<KeepActions, 'finishSave'>
type Keeping = Pick<KeepActions, 'snapshot' | 'restore'>

function marking(): Marking & ThisType<ComparisonSelf> {
  return {
    // The comparison now matches an entry of the vault, so replacing it
    // loses nothing until it is next edited.
    markSaved(): void {
      this.diffSaved = true
    },
    // What is on screen no longer matches an entry of the vault.
    markUnsaved(): void {
      this.diffSaved = false
    },
    // Swapped sides are no longer in the order the saved copy holds.
    swap(): void {
      ;[this.left, this.right] = [this.right, this.left]
      this.diffSaved = false
    },
    clear(): void {
      Object.assign(this, { left: null, right: null, stats: null, diffSaved: false })
      const inputs = { pasteLeft: '', pasteRight: '', pasteLeftFile: null, pasteRightFile: null }
      Object.assign(this, inputs)
    }
  }
}

const savedText = (ttlHours: number | null | undefined): string =>
  ttlHours === null || ttlHours === undefined || ttlHours === 0
    ? t('diffNotices.savedKeptUntilYouDelete')
    : t('diffNotices.savedExpiresIn', { hours: ttlHours })

function finishing(): Finishing & ThisType<ComparisonSelf> {
  return {
    // What was put off for a save first goes on; otherwise a paste is
    // compared, and the save is said.
    async finishSave(isPasted, ttlHours): Promise<void> {
      this.markSaved()
      if (this.replaceAfterSave) {
        this.showNotice(t('diffNotices.savedLoadingTheDroppedFile'))
        return this.finishReplaceAfterSave()
      }
      if (this.pickAfterSave) {
        this.showNotice(t('diffNotices.savedLoadingTheFile'))
        this.finishPickAfterSave()
        return
      }
      if (isPasted) this.comparePasted()
      this.markSaved()
      this.showNotice(savedText(ttlHours))
    }
  }
}

function snapshotting(): Pick<Keeping, 'snapshot'> & ThisType<ComparisonSelf> {
  return {
    // Everything a saved diff needs to reopen, pasted text included.
    snapshot(): ComparisonSnapshot {
      return {
        mode: this.mode,
        left: this.left,
        right: this.right,
        pasteLeft: this.pasteLeft,
        pasteRight: this.pasteRight,
        pasteLeftFile: this.pasteLeftFile,
        pasteRightFile: this.pasteRightFile,
        pasteLeftName: this.pasteLeftName,
        pasteRightName: this.pasteRightName,
        renderSideBySide: this.renderSideBySide,
        ignoreTrimWhitespace: this.ignoreTrimWhitespace,
        semanticView: this.semanticView
      }
    }
  }
}

function restoring(): Pick<Keeping, 'restore'> & ThisType<ComparisonSelf> {
  return {
    // The counts of the comparison before would caption this one, so they
    // go. It is in the vault already, so replacing it later loses nothing.
    restore(payload): void {
      Object.assign(this, { stats: null, ...restoredState(payload) })
      this.semanticView = shouldRestoreSemantic(payload, {
        canCompareDiagram: this.canCompareDiagram(),
        canCompareDeps: this.canCompareDeps(),
        delimitedFormat: this.delimitedFormat()
      })
      this.diffSaved = true
    }
  }
}

export function keepActions(): KeepActions & ThisType<ComparisonSelf> {
  return { ...marking(), ...finishing(), ...snapshotting(), ...restoring() }
}
