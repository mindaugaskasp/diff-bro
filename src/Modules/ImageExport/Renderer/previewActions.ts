import { t } from '../../../Shared/Ui/Locale/t'
import type { ImageExportPorts } from './ImageExportPorts'
import type { ImageExportActions, ImageExportSelf } from './ImageExportStore'

type Previewing = Pick<ImageExportActions, 'copy' | 'save' | 'close'>

// What the preview of a picture does with it. The picture is main's to
// hold: none of these sends it back to be read again.
export function previewActions(ports: ImageExportPorts): Previewing & ThisType<ImageExportSelf> {
  return {
    async copy(): Promise<void> {
      const copied = await ports.camera.copyImage({})
      this.isCopied = copied.ok
      ports.notify(
        copied.ok
          ? t('imageExportNotices.diffImageCopiedToClipboard')
          : t('imageExportNotices.couldNotCopyTheImage')
      )
    },
    async save(): Promise<void> {
      const saved = await ports.camera.saveImage({ name: this.picture?.name ?? 'diff' })
      if (saved.ok) ports.notify(t('imageExportNotices.savedTo', { path: saved.value.path }))
      else if (saved.error !== 'cancelled')
        ports.notify(t('imageExportNotices.couldNotSaveTheImage'))
    },
    close(): void {
      this.picture = null
      this.isPending = false
      void ports.camera.forgetImage({})
    }
  }
}
