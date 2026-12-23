import { type Route, route } from '../../../Shared/Ipc/route'
import { ok } from '../../../Shared/Kernel/ok'
import type { ImageCaptureService } from '../Application/ImageCaptureService'
import type { ViewFreezeService } from '../Application/ViewFreezeService'
import { appendImageSliceChannel } from '../Contract/AppendImageSliceChannel'
import { captureImageChannel } from '../Contract/CaptureImageChannel'
import { copyImageChannel } from '../Contract/CopyImageChannel'
import { forgetImageChannel } from '../Contract/ForgetImageChannel'
import { freezeViewChannel } from '../Contract/FreezeViewChannel'
import { saveImageChannel } from '../Contract/SaveImageChannel'
import { stitchImageChannel } from '../Contract/StitchImageChannel'
import { thawViewChannel } from '../Contract/ThawViewChannel'

export function imageRoutes(pictures: ImageCaptureService, still: ViewFreezeService): Route[] {
  return [
    route(captureImageChannel, async ({ rect }, caller) => pictures.capture(rect, caller)),
    route(appendImageSliceChannel, async ({ rect, isFirst }, caller) =>
      pictures.appendSlice({ rect, isFirst: isFirst === true }, caller)
    ),
    route(stitchImageChannel, (_asked, caller) => pictures.stitch(caller)),
    route(freezeViewChannel, async (_asked, caller) => still.freeze(caller)),
    route(thawViewChannel, (_asked, caller) => still.thaw(caller)),
    route(copyImageChannel, async () => pictures.copy()),
    route(saveImageChannel, async ({ name }, caller) => pictures.save(name, caller)),
    route(forgetImageChannel, () => {
      pictures.forget()
      return ok(null)
    })
  ]
}
