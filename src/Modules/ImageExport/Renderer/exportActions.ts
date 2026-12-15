import { t } from '../../../Shared/Ui/Locale/t'
import { cameraScroller } from './cameraScroller'
import type { ImageExportPorts } from './ImageExportPorts'
import type { ImageExportActions, ImageExportSelf } from './ImageExportStore'

type Exporting = Pick<ImageExportActions, 'canExport' | 'exportSaved' | 'exportCurrent'>

function currentActions(
  ports: ImageExportPorts
): Pick<Exporting, 'canExport' | 'exportCurrent'> & ThisType<ImageExportSelf> {
  return {
    // A streamed comparison can be photographed too: its viewer gives the
    // camera a scroller like any other.
    canExport(): boolean {
      return ports.comparison().isOnScreen()
    },
    // What is on screen now, saved or not. Lines picked in either pane
    // make the picture of those alone.
    async exportCurrent(): Promise<void> {
      if (!this.canExport()) {
        ports.notify(t('imageExportNotices.nothingToExportYet'))
        return
      }
      const taken = await this.shoot({ band: cameraScroller.current()?.selection() ?? null })
      if (!taken) {
        ports.notify(t('imageExportNotices.couldNotTakeAPicture'))
        return
      }
      const [left, right] = ports.comparison().sideNames()
      this.picture = { id: null, name: `${left} ↔ ${right}`, subject: 'diff', ...taken }
    }
  }
}

export function exportActions(ports: ImageExportPorts): Exporting & ThisType<ImageExportSelf> {
  return {
    ...currentActions(ports),
    // A picture of a saved comparison in the app's own view: it is put on
    // screen for as long as the shot takes and no longer. Left there, it
    // would stand in for the person's live work and call it saved.
    async exportSaved(id): Promise<void> {
      const name = ports.savedDiffs.nameOf(id)
      if (name === null) return
      const payload = await ports.savedDiffs.load(id)
      if (payload === null || payload === undefined) {
        ports.notify(t('imageExportNotices.thisSavedDiffHasExpired'))
        return
      }
      const putBack = ports.comparison().showSaved(payload)
      const taken = await this.shoot({ shouldAwaitRedraw: true }).finally(putBack)
      if (taken) this.picture = { id, name, subject: 'diff', ...taken }
      else ports.notify(t('imageExportNotices.couldNotTakeAPicture'))
    }
  }
}
