import { app } from 'electron'
import { answerInTerminal } from './Cli/answerInTerminal'
import { APP_TRAY } from './Tray/appTray'
import { applyHeadlessSwitches } from './Boot/applyHeadlessSwitches'
import { registerBundleScheme } from './Security/registerBundleScheme'
import { chooseLaunch } from './Boot/chooseLaunch'
import { separateDevProfile } from './Boot/separateDevProfile'
import { CLI } from './Cli/cli'
import { installCrashHooks } from './ErrorLog/installCrashHooks'
import { OPEN_WITH_QUEUE } from './Cli/openWithQueue'
import { holdQuitForStores } from './Vault/holdQuitForStores'

// Before app ready, while the command line is mutable.
applyHeadlessSwitches()
registerBundleScheme()
separateDevProfile()
installCrashHooks()
const cold = CLI.parse(process.argv)
OPEN_WITH_QUEUE.listen()
answerInTerminal(cold)
chooseLaunch(cold)

// Every route out of the app passes here first, so the tray's close handler
// knows a real quit and lets the window go.
app.on('before-quit', APP_TRAY.markQuitting)
app.on('will-quit', holdQuitForStores)
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
