import { openClaudeLinkChannel } from './OpenClaudeLinkChannel'
import { openLinkChannel } from './OpenLinkChannel'

// Every channel of the module, for the preload's list.
export const LINK_CHANNELS = [openLinkChannel, openClaudeLinkChannel] as const
