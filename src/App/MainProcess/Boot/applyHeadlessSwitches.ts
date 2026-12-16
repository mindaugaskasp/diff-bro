import { app } from 'electron'

// Docker and headless CI only, which DIFFBRO_DOCKER marks: no GPU, run as
// root, so Chromium's sandbox and GPU compositing are off. Never on a
// desktop, and never in a packaged build. Called before the app is ready,
// while the command line can still change.
export function applyHeadlessSwitches(): void {
  if (app.isPackaged || !process.env['DIFFBRO_DOCKER']) return
  app.commandLine.appendSwitch('no-sandbox')
  app.commandLine.appendSwitch('disable-gpu')
  app.commandLine.appendSwitch('disable-dev-shm-usage')
  app.disableHardwareAcceleration()
}
