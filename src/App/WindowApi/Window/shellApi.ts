import type { PreloadPorts } from '../Channel/PreloadPorts'

type Told = (told: unknown) => void
type Stop = () => void

interface ShellApi {
  readonly onAppUpdated: (listener: (version: string) => void) => Stop
  readonly onMenuAction: (listener: Told) => Stop
  readonly onFullScreenChange: (listener: Told) => Stop
  readonly onQuickLookShow: (listener: () => void) => Stop
  readonly onQuickLookDismiss: (listener: () => void) => Stop
  readonly onQuickLookOpen: (listener: Told) => Stop
  readonly onCliCommand: (listener: Told) => Stop
  readonly onFileReading: (listener: Told) => Stop
  readonly cliReady: () => void
  readonly quickLookCapturingShortcut: (isCapturing: unknown) => void
}

type Pushed = Pick<
  ShellApi,
  'onMenuAction' | 'onFullScreenChange' | 'onQuickLookOpen' | 'onCliCommand' | 'onFileReading'
>

function pushedEvents(listen: PreloadPorts['listen']): Pushed {
  const heard =
    (name: string) =>
    (listener: Told): Stop =>
      listen(name, listener)
  return {
    onMenuAction: heard('menu:action'),
    onFullScreenChange: heard('window:fullscreen'),
    // Main window: a result chosen in the launcher, as { kind, id }.
    onQuickLookOpen: heard('quicklook:openInMain'),
    onCliCommand: heard('cli:command'),
    // A file the window asked for is being read.
    onFileReading: heard('file:reading')
  }
}

// What the app shell says to and hears from the window: menu actions, full
// screen, the launcher's summons, a newer bundle, and the terminal command.
export function shellApi({ listen, send }: PreloadPorts): ShellApi {
  return {
    ...pushedEvents(listen),
    onAppUpdated: (listener) =>
      listen('app:updated', (version) => {
        listener(String(version))
      }),
    onQuickLookShow: (listener) =>
      listen('quicklook:show', () => {
        listener()
      }),
    // Main leaves the hide to the launcher's fade.
    onQuickLookDismiss: (listener) =>
      listen('quicklook:dismiss', () => {
        listener()
      }),
    cliReady: (): void => {
      send('cli:ready', undefined)
    },
    // While Settings captures a chord, the shortcut must not answer it.
    quickLookCapturingShortcut: (isCapturing): void => {
      send('quicklook:capturing-shortcut', isCapturing === true)
    }
  }
}
