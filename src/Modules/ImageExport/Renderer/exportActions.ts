import { t } from '../../../Shared/Ui/Locale/t'
import { cameraScroller } from './cameraScroller'
import { hasChangedWithin } from './hasChangedWithin'
import type { ImageExportPorts } from './ImageExportPorts'
import type { ImageExportActions, ImageExportSelf } from './ImageExportStore'
import { type Sitting, takePicture } from './takePicture'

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
      const [left, right] = ports.comparison().sideNames()
      await takePicture(this, ports, {
        label: { id: null, name: `${left} ↔ ${right}`, subject: 'diff' },
        band: cameraScroller.current()?.selection() ?? null,
        failure: t('imageExportNotices.couldNotTakeAPicture'),
        read: async () => Promise.resolve(null),
        pose: async () => Promise.resolve(null),
        strike: (): void => undefined
      })
    }
  }
}

interface Saved {
  readonly id: string
  readonly name: string
}

// No frame count is safe for a comparison just put on screen: it says when it is drawn afresh.
function savedSitting(ports: ImageExportPorts, { id, name }: Saved): Sitting {
  const undone: (() => void)[] = []
  const opened: unknown[] = []
  return {
    label: { id, name, subject: 'diff' },
    band: null,
    failure: t('imageExportNotices.couldNotTakeAPicture'),
    read: async (): Promise<string | null> => {
      const payload = await ports.savedDiffs.load(id)
      if (payload === null || payload === undefined) {
        return t('imageExportNotices.thisSavedDiffHasExpired')
      }
      opened.push(payload)
      return null
    },
    pose: async (): Promise<string | null> => {
      for (const payload of opened) undone.push(ports.comparison().showSaved(payload))
      await hasChangedWithin(ports.comparison().revision, { frameSource: ports.frames() })
      return null
    },
    strike: (): void => {
      for (const putBack of undone) putBack()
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
      // Its row already says so: no preview opens only to close.
      if (ports.savedDiffs.isExpired(id)) {
        ports.notify(t('imageExportNotices.thisSavedDiffHasExpired'))
        return
      }
      await takePicture(this, ports, savedSitting(ports, { id, name }))
    }
  }
}
