import { appendImageSliceChannel } from './AppendImageSliceChannel'
import { captureImageChannel } from './CaptureImageChannel'
import { copyImageChannel } from './CopyImageChannel'
import { forgetImageChannel } from './ForgetImageChannel'
import { freezeViewChannel } from './FreezeViewChannel'
import { saveImageChannel } from './SaveImageChannel'
import { stitchImageChannel } from './StitchImageChannel'
import { thawViewChannel } from './ThawViewChannel'

// Every channel of the module, for the preload's list.
export const IMAGE_CHANNELS = [
  captureImageChannel,
  appendImageSliceChannel,
  stitchImageChannel,
  copyImageChannel,
  saveImageChannel,
  forgetImageChannel,
  freezeViewChannel,
  thawViewChannel
] as const
