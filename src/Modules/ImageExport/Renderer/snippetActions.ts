import { t } from '../../../Shared/Ui/Locale/t'
import type { ImageExportPorts, PhotographedSnippet } from './ImageExportPorts'
import type { ImageExportActions, ImageExportSelf } from './ImageExportStore'
import { isTrueWithin } from './isTrueWithin'
import { type Sitting, takePicture } from './takePicture'

// A diagram is drawn behind a large import and a cold parser tries
// again for most of a second. Generous, because the wait ends the moment
// the stage is painted: this only bounds a drawing that never comes.
const STAGE_READY_FRAMES = 600

type Staging = Pick<ImageExportActions, 'exportSnippet' | 'markStagePainted' | 'markStageFailed'>

// The text of a snippet that may be drawn, or the key of why not.
async function drawableCode(
  ports: ImageExportPorts,
  id: string,
  entry: PhotographedSnippet
): Promise<{ code: string } | { refusalKey: string }> {
  // Before anything reads it: a picture of a mask is no use, and one of
  // the text is the very thing the mask is there to prevent.
  if (entry.isSecret) return { refusalKey: 'imageExportNotices.hiddenSnippetsCanTBe' }
  const code = await ports.snippets.load(id)
  return code === null ? { refusalKey: 'imageExportNotices.thatSnippetCouldNotBe' } : { code }
}

function stageMarks(): Pick<Staging, 'markStagePainted' | 'markStageFailed'> &
  ThisType<ImageExportSelf> {
  return {
    markStagePainted(): void {
      if (this.snippetStage) this.snippetStage.isReady = true
    },
    markStageFailed(): void {
      if (this.snippetStage) this.snippetStage.hasFailed = true
    }
  }
}

// Waits for the stage to say it is painted or that it failed; true where
// it is painted.
async function isStagePainted(self: ImageExportSelf, ports: ImageExportPorts): Promise<boolean> {
  const isSettled = (): boolean =>
    self.snippetStage?.isReady === true || self.snippetStage?.hasFailed === true
  await isTrueWithin(isSettled, { frames: STAGE_READY_FRAMES, frameSource: ports.frames() })
  return self.snippetStage?.hasFailed !== true
}

interface Staged {
  readonly id: string
  readonly name: string
  readonly language: string
  readonly code: string
}

// The stage covers the column for one shot and comes down whatever happens.
function stagedSitting(
  ...[self, ports, staged]: [ImageExportSelf, ImageExportPorts, Staged]
): Sitting {
  const { id, name, language, code } = staged
  return {
    label: { id, name, subject: language === 'mermaid' ? 'diagram' : 'snippet' },
    band: null,
    failure: t('imageExportNotices.couldNotTakeAPicture2'),
    pose: async (): Promise<string | null> => {
      const snippetStage = { name, language, code, isReady: false, hasFailed: false }
      Object.assign(self, { snippetStage })
      const isPainted = await isStagePainted(self, ports)
      return isPainted ? null : t('imageExportNotices.thatDiagramCouldNotBe')
    },
    strike: (): void => {
      Object.assign(self, { snippetStage: null })
    }
  }
}

export function snippetActions(ports: ImageExportPorts): Staging & ThisType<ImageExportSelf> {
  return {
    ...stageMarks(),
    // A picture of the app's own drawing of a snippet: a diagram where it
    // is one, coloured code otherwise.
    async exportSnippet(id): Promise<void> {
      const entry = ports.snippets.entryOf(id)
      if (!entry) return
      const drawable = await drawableCode(ports, id, entry)
      if ('refusalKey' in drawable) {
        ports.notify(t(drawable.refusalKey))
        return
      }
      const { name, language } = entry
      await takePicture(
        this,
        ports,
        stagedSitting(this, ports, { id, name, language, ...drawable })
      )
    }
  }
}
