import { setStartAtLoginChannel } from './SetStartAtLoginChannel'
import { startAtLoginChannel } from './StartAtLoginChannel'
import { traySupportedChannel } from './TraySupportedChannel'

// Every channel of the module, for the preload's list.
export const TRAY_CHANNELS = [
  traySupportedChannel,
  startAtLoginChannel,
  setStartAtLoginChannel
] as const
