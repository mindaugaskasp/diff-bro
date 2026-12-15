import { allowDroppedPathChannel } from './AllowDroppedPathChannel'
import { clipboardFilesChannel } from './ClipboardFilesChannel'
import { closeStreamChannel } from './CloseStreamChannel'
import { exportTextChannel } from './ExportTextChannel'
import { openStreamChannel } from './OpenStreamChannel'
import { pickFileChannel } from './PickFileChannel'
import { readFileChannel } from './ReadFileChannel'
import { streamLinesChannel } from './StreamLinesChannel'

// Every channel of the module, for the preload's list.
export const COMPARISON_CHANNELS = [
  allowDroppedPathChannel,
  clipboardFilesChannel,
  closeStreamChannel,
  exportTextChannel,
  openStreamChannel,
  pickFileChannel,
  readFileChannel,
  streamLinesChannel
] as const
