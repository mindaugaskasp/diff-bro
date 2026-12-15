import { ensureMainWindow } from '../Window/ensureMainWindow'
import { LAUNCHER } from './launcher'

// A row chosen in the launcher, on its own channel to the main window; a
// window just made has no listener yet, so it waits for the page to load.
export function openInMain(chosen: unknown): void {
  LAUNCHER.current()?.hide()
  const main = ensureMainWindow()
  if (main === null) return
  const hand = (): void => {
    main.webContents.send('quicklook:openInMain', chosen)
  }
  if (main.webContents.isLoading()) main.webContents.once('did-finish-load', hand)
  else hand()
}
