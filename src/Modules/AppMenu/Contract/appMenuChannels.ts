import { isPackagedChannel } from './IsPackagedChannel'
import { noteMenuViewChannel } from './NoteMenuViewChannel'
import { quitAppChannel } from './QuitAppChannel'
import { reportIssueChannel } from './ReportIssueChannel'
import { setLocaleChannel } from './SetLocaleChannel'
import { toggleDevToolsChannel } from './ToggleDevToolsChannel'

// Every channel of the module the preload invokes; the version is asked
// while the window waits, apart from these.
export const APP_MENU_CHANNELS = [
  toggleDevToolsChannel,
  isPackagedChannel,
  quitAppChannel,
  reportIssueChannel,
  setLocaleChannel,
  noteMenuViewChannel
] as const
