import type { BrowserWindow, Rectangle } from 'electron'

// A window made unresizable keeps its size on Windows, so it is let go for the write.
export function moveLauncher(launcher: BrowserWindow, bounds: Rectangle): void {
  launcher.setResizable(true)
  launcher.setBounds(bounds)
  launcher.setResizable(false)
}
