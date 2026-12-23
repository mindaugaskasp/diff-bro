import { contextBridge, ipcRenderer, webUtils } from 'electron'
import { composeWindowApi } from './composeWindowApi'

// The preload's one touch of Electron: both windows share it.
contextBridge.exposeInMainWorld(
  'api',
  composeWindowApi({
    invoke: async (name, request): Promise<unknown> => ipcRenderer.invoke(name, request),
    sendSync: (name, request): unknown => ipcRenderer.sendSync(name, request),
    send: (name, message): void => {
      ipcRenderer.send(name, message)
    },
    listen: (name, listener) => {
      const hear = (...[, told]: readonly unknown[]): void => {
        listener(told)
      }
      ipcRenderer.on(name, hear)
      return (): void => {
        ipcRenderer.removeListener(name, hear)
      }
    },
    pathForFile: (file) => webUtils.getPathForFile(file)
  })
)
