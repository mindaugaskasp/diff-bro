import { err } from '../../../Shared/Kernel/err'
import { ok } from '../../../Shared/Kernel/ok'
import type { Result } from '../../../Shared/Kernel/Result'
import type { Bitmap } from '../Domain/Bitmap'
import { MAX_PREVIEW_HEIGHT } from '../Domain/maxPreviewHeight'
import { MAX_PREVIEW_WIDTH } from '../Domain/maxPreviewWidth'
import { previewSize } from '../Domain/previewSize'
import type { Size } from '../Domain/Rect'
import { safeImageName } from '../Domain/safeImageName'
import { stitchBitmaps } from '../Domain/stitchBitmaps'
import type { CapturePorts, Picture } from './Ports/CapturePorts'
import { shootStrip } from './shootStrip'

// What a window is shown of a picture: a preview, and the picture's own
// size in device pixels.
export interface ShownPicture extends Size {
  readonly previewUrl: string
}

// The picture stays in main: a window gets a preview, and its bytes never cross back.
export class ImageCaptureService {
  private strips: Bitmap[] = []
  private last: { picture: Picture; scaleFactor: number } | null = null

  public constructor(private readonly ports: CapturePorts) {}

  // One shot, finished at once: the whole picture of what fits its pane.
  public async capture(
    rect: unknown,
    caller: unknown
  ): Promise<Result<ShownPicture, 'no-window' | 'bad-rect' | 'empty'>> {
    const page = this.ports.pageOf(caller)
    if (!page) return err('no-window')
    this.strips = []
    const strip = await shootStrip(page, rect)
    if (!strip) return err('bad-rect')
    this.strips.push(strip)
    return this.finish(page.scaleFactor())
  }

  // One strip of a tall picture. The first starts the picture afresh, so a
  // run that was abandoned is never on top of the next.
  public async appendSlice(
    asked: { rect: unknown; isFirst: boolean },
    caller: unknown
  ): Promise<Result<null, 'no-window' | 'bad-rect'>> {
    const page = this.ports.pageOf(caller)
    if (!page) return err('no-window')
    if (asked.isFirst) this.strips = []
    const strip = await shootStrip(page, asked.rect)
    if (!strip) return err('bad-rect')
    this.strips.push(strip)
    return ok(null)
  }

  public stitch(caller: unknown): Result<ShownPicture, 'no-window' | 'empty'> {
    const page = this.ports.pageOf(caller)
    return page ? this.finish(page.scaleFactor()) : err('no-window')
  }

  public copy(): Result<null, 'nothing-captured'> {
    if (!this.last) return err('nothing-captured')
    this.last.picture.copy()
    return ok(null)
  }

  // The picture becomes a PNG only here: it is the costliest step, and
  // most pictures are only ever copied.
  public async save(
    name: unknown,
    caller: unknown
  ): Promise<Result<{ path: string }, 'nothing-captured' | 'cancelled'>> {
    const { last } = this
    if (!last) return err('nothing-captured')
    const path = await this.ports.saveTarget(safeImageName(name), caller)
    if (path === null) return err('cancelled')
    await this.ports.keepBytes(path, last.picture.png(last.scaleFactor))
    return ok({ path })
  }

  // The preview is closed: a picture of the person's work is not held for
  // the rest of the session.
  public forget(): void {
    this.last = null
    this.strips = []
  }

  private finish(scaleFactor: number): Result<ShownPicture, 'empty'> {
    const joined = stitchBitmaps(this.strips)
    this.strips = []
    if (!joined) return err('empty')
    const picture = this.ports.pictureOf(joined, scaleFactor)
    this.last = { picture, scaleFactor }
    const { width, height } = joined
    const most = { width: MAX_PREVIEW_WIDTH * scaleFactor, height: MAX_PREVIEW_HEIGHT }
    const previewUrl = picture.previewUrl(previewSize(joined, most), scaleFactor)
    return ok({ previewUrl, width, height })
  }
}
