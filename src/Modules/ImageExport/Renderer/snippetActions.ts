import { t } from '../../../Shared/Ui/Locale/t'
import type { ImageExportPorts, PhotographedSnippet } from './ImageExportPorts'
import type { ImageExportActions, ImageExportSelf } from './ImageExportStore'
import { isTrueWithin } from './isTrueWithin'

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
}

// The picture of what is on the stage, kept or its failure said.
async function shootStage(
  ...[self, ports, staged]: [ImageExportSelf, ImageExportPorts, Staged]
): Promise<void> {
  if (!(await isStagePainted(self, ports))) {
    ports.notify(t('imageExportNotices.thatDiagramCouldNotBe'))
    return
  }
  const taken = await self.shoot()
  const { id, name } = staged
  const subject = staged.language === 'mermaid' ? 'diagram' : 'snippet'
  if (taken) Object.assign(self, { picture: { id, name, subject, ...taken } })
  else ports.notify(t('imageExportNotices.couldNotTakeAPicture2'))
}

export function snippetActions(ports: ImageExportPorts): Staging & ThisType<ImageExportSelf> {
  return {
    ...stageMarks(),
    // A picture of the app's own drawing of a snippet: a diagram where it
    // is one, coloured code otherwise. The stage covers the column for one
    // shot and comes down whatever happens.
    async exportSnippet(id): Promise<void> {
      const entry = ports.snippets.entryOf(id)
      if (!entry) return
      const drawable = await drawableCode(ports, id, entry)
      if ('refusalKey' in drawable) {
        ports.notify(t(drawable.refusalKey))
        return
      }
      const { name, language } = entry
      this.snippetStage = { name, language, code: drawable.code, isReady: false, hasFailed: false }
      await shootStage(this, ports, { id, name, language }).finally(() => {
        this.snippetStage = null
      })
    }
  }
}
