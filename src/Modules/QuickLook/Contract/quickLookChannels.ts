import { fitQuickLookChannel } from './FitQuickLookChannel'
import { hideQuickLookChannel } from './HideQuickLookChannel'
import { openInMainChannel } from './OpenInMainChannel'
import { pointQuickLookChannel } from './PointQuickLookChannel'
import { setQuickLookShortcutChannel } from './SetQuickLookShortcutChannel'
import { toggleQuickLookChannel } from './ToggleQuickLookChannel'

// Every channel of the module, for the preload's list.
export const QUICK_LOOK_CHANNELS = [
  toggleQuickLookChannel,
  setQuickLookShortcutChannel,
  hideQuickLookChannel,
  openInMainChannel,
  fitQuickLookChannel,
  pointQuickLookChannel
] as const
