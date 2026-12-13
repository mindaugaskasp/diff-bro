import { app } from 'electron'
import { askForDraft } from '../Cli/askForDraft'
import type { CLI } from '../Cli/cli'
import { logCli } from '../Cli/logCli'
import { startApp } from './startApp'
import { takeSecondLaunch } from './takeSecondLaunch'

type Launch = ReturnType<typeof CLI.parse>

// Quitting the instant the lock is lost raced the payload out of the door:
// the owner intermittently never saw `second-instance`.
const HAND_OVER_MS = 150

// The prompt is async, so the whole launch is sequenced behind it.
export async function boot(cold: Launch): Promise<void> {
  const start = await askForDraft(cold)
  const lock = { version: app.getVersion(), draftPath: start.draftPath }
  if (!app.requestSingleInstanceLock(lock)) {
    logCli('lock lost, handing over to the running app')
    setTimeout(() => {
      app.quit()
    }, HAND_OVER_MS)
    return
  }
  app.on('second-instance', takeSecondLaunch)
  void app.whenReady().then(() => {
    startApp(start)
  })
}
