import { BrowserWindow } from 'electron'
import { fieldOf } from '../Legacy/fieldOf'

// A window as a request's caller is asked of it, by the members used.
interface CallerWindow {
  isFullScreen(): boolean
  setFullScreen(isWanted: boolean): void
}

// The window whose page sent a request, if it has one.
export function callerWindow(caller: unknown): CallerWindow | undefined {
  const sender = fieldOf(caller, 'sender')
  return BrowserWindow.getAllWindows().find((open) => open.webContents === sender)
}
