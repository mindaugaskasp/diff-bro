import type { Invoke } from '../../../Shared/Ipc/channelApi'

// Electron's ipcRenderer and webUtils, by the little the preload asks of them.
export interface PreloadPorts {
  readonly invoke: Invoke
  // Answered while the window waits, for what a store reads during setup.
  readonly sendSync: (name: string, request: unknown) => unknown
  // One way, renderer to main, never answered.
  readonly send: (name: string, message: unknown) => void
  // What main says without being asked; the listener hears the payload alone,
  // until what is returned is called.
  readonly listen: (name: string, listener: (told: unknown) => void) => () => void
  readonly pathForFile: (file: File) => string
}
