import { z } from '../../../Shared/Kernel/z'

// What a window is shown of a picture: a preview, and the picture's own
// size in device pixels. The picture itself stays in main.
export const ShownPictureSchema = z.object({
  previewUrl: z.string(),
  width: z.number(),
  height: z.number()
})
