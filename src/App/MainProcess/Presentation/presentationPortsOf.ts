import type { PresentationPorts } from '../../../Modules/Presentation/index'
import { callerWindow } from '../Window/callerWindow'

// Only main may ask Electron, so the page states an intent and hears the state.
export function presentationPortsOf(): PresentationPorts {
  return {
    isFullScreen: (caller) => callerWindow(caller)?.isFullScreen() === true,
    setFullScreen: (caller, wanted): void => {
      const asking = callerWindow(caller)
      if (typeof wanted === 'boolean' && asking && asking.isFullScreen() !== wanted) {
        asking.setFullScreen(wanted)
      }
    }
  }
}
