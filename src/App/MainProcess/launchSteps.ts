import { app } from 'electron'
import { CLI } from './cli'
import { CLI_ROUTE } from './cliRoute'
import type { ColdStart } from './ColdStart'
import { ensureMainWindow } from './ensureMainWindow'
import { OPEN_WITH_QUEUE } from './openWithQueue'
import type { StartupStep } from './StartupStep'

const listenActivate = (): void => {
  app.on('activate', ensureMainWindow)
}

// What this launch carried, once there is a window to deliver it to. The lock
// was won, so a staged draft never left this process; a cold `diffbro …` is
// this process, so its own argv carries the command.
export function launchSteps({ command, draftPath }: ColdStart): StartupStep[] {
  return [
    [
      'draft',
      (): void => {
        CLI.discardDraft(draftPath)
      }
    ],
    ['draftSweep', CLI.sweepDrafts],
    [
      'cli',
      (): void => {
        CLI_ROUTE.routeCliArgv(process.argv, process.cwd(), command)
      }
    ],
    ['openWith', OPEN_WITH_QUEUE.drain],
    ['activate', listenActivate]
  ]
}
