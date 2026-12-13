import { app } from 'electron'
import { answerInTerminal } from './answerInTerminal'
import { APP_TRAY } from './appTray'
import { applyHeadlessSwitches } from './applyHeadlessSwitches'
import { chooseLaunch } from './chooseLaunch'
import { CLI } from './cli'
import { installCrashHooks } from './installCrashHooks'
import { OPEN_WITH_QUEUE } from './openWithQueue'

// Before app ready, while the command line is mutable.
applyHeadlessSwitches()
installCrashHooks()
const cold = CLI.parse(process.argv)
OPEN_WITH_QUEUE.listen()
answerInTerminal(cold)
chooseLaunch(cold)

// Every route out of the app passes here first, so the tray's close handler
// knows a real quit and lets the window go.
app.on('before-quit', APP_TRAY.markQuitting)
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
