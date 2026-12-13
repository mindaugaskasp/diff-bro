import { chooseLogFolderChannel } from './ChooseLogFolderChannel'
import { clearLogChannel } from './ClearLogChannel'
import { logErrorChannel } from './LogErrorChannel'
import { logFolderChannel } from './LogFolderChannel'
import { readLogChannel } from './ReadLogChannel'
import { resetLogFolderChannel } from './ResetLogFolderChannel'
import { revealLogChannel } from './RevealLogChannel'

// Every channel of the module, for the preload's list.
export const ERROR_LOG_CHANNELS = [
  logErrorChannel,
  readLogChannel,
  clearLogChannel,
  revealLogChannel,
  logFolderChannel,
  chooseLogFolderChannel,
  resetLogFolderChannel
] as const
