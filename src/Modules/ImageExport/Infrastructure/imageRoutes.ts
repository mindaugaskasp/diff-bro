import { type Route, route } from '../../../Shared/Ipc/route'
import { ok } from '../../../Shared/Kernel/ok'
import type { ImageCaptureService } from '../Application/ImageCaptureService'
import { appendImageSliceChannel } from '../Contract/AppendImageSliceChannel'
import { captureImageChannel } from '../Contract/CaptureImageChannel'
import { copyImageChannel } from '../Contract/CopyImageChannel'
import { forgetImageChannel } from '../Contract/ForgetImageChannel'
import { saveImageChannel } from '../Contract/SaveImageChannel'
import { stitchImageChannel } from '../Contract/StitchImageChannel'

export function imageRoutes(pictures: ImageCaptureService): Route[] {
  return [
    route(captureImageChannel, async ({ rect }, caller) => pictures.capture(rect, caller)),
    route(appendImageSliceChannel, async ({ rect, isFirst }, caller) =>
      pictures.appendSlice({ rect, isFirst: isFirst === true }, caller)
    ),
    route(stitchImageChannel, (_asked, caller) => pictures.stitch(caller)),
    route(copyImageChannel, () => pictures.copy()),
    route(saveImageChannel, async ({ name }, caller) => pictures.save(name, caller)),
    route(forgetImageChannel, () => {
      pictures.forget()
      return ok(null)
    })
  ]
}
