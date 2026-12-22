import { BrowserWindow } from 'electron'
import { fieldOf } from '../Legacy/fieldOf'
import { devUrl } from '../Window/devUrl'
import { isAppPage } from './isAppPage'

// Electron throws for a frame that was disposed while its message was queued.
function frameOf(event: unknown): unknown {
  try {
    return fieldOf(event, 'senderFrame')
  } catch {
    return null
  }
}

function isAppWindow(sender: unknown): boolean {
  return BrowserWindow.getAllWindows().some((window) => window.webContents === sender)
}

// Whether a message came from the top frame of one of the app's own windows
// while it shows one of the app's own pages. Nothing else is ever answered.
export function isOwnFrame(event: unknown): boolean {
  const frame = frameOf(event)
  const url = fieldOf(frame, 'url')
  if (fieldOf(frame, 'parent') !== null || typeof url !== 'string') return false
  return isAppPage(url, devUrl()) && isAppWindow(fieldOf(event, 'sender'))
}
