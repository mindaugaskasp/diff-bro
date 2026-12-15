import { posix, win32 } from 'node:path'
import type { Machine } from './Machine'

const CONFIG = 'claude_desktop_config.json'

// The config Claude Desktop reads, or null where it does not ship.
export function desktopConfigPath({ home, platform, roaming }: Machine): string | null {
  if (platform === 'darwin') {
    return posix.join(home, 'Library', 'Application Support', 'Claude', CONFIG)
  }
  if (platform !== 'win32') return null
  return win32.join(roaming ?? win32.join(home, 'AppData', 'Roaming'), 'Claude', CONFIG)
}
