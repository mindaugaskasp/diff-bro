import type { LogFolder } from '../../Modules/Settings/renderer'
import { fieldOf } from './fieldOf'
import { folderPlaceOf } from './folderPlaceOf'

export const logFolder: LogFolder = {
  place: async () => folderPlaceOf(await window.api.logDirGet()),
  choose: async () => (fieldOf(await window.api.logDirChoose(), 'ok') === true ? 'moved' : 'kept'),
  reset: async () => {
    await window.api.logDirReset()
  },
  reveal: () => {
    void window.api.revealLog()
  },
  clear: async () => {
    await window.api.clearLog()
  }
}
