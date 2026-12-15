import type { PreloadPorts } from '../Channel/PreloadPorts'

type Told = (told: unknown) => void

interface ShellApi {
  readonly onAppUpdated: (listener: (version: string) => void) => void
  readonly onMenuAction: (listener: Told) => void
  readonly onFullScreenChange: (listener: Told) => void
  readonly onQuickLookShow: (listener: () => void) => void
  readonly onQuickLookDismiss: (listener: () => void) => void
  readonly onQuickLookOpen: (listener: Told) => void
  readonly onCliCommand: (listener: Told) => void
  readonly onFileReading: (listener: Told) => void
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
    (listener: Told): void => {
      listen(name, listener)
    }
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
    onAppUpdated: (listener): void => {
      listen('app:updated', (version) => {
        listener(String(version))
      })
    },
    onQuickLookShow: (listener): void => {
      listen('quicklook:show', () => {
        listener()
      })
    },
    // Main leaves the hide to the launcher's fade.
    onQuickLookDismiss: (listener): void => {
      listen('quicklook:dismiss', () => {
        listener()
      })
    },
    cliReady: (): void => {
      send('cli:ready', undefined)
    },
    // While Settings captures a chord, the shortcut must not answer it.
    quickLookCapturingShortcut: (isCapturing): void => {
      send('quicklook:capturing-shortcut', isCapturing === true)
    }
  }
}
