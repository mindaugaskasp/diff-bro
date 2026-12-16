import { CLI_ROUTE } from '../Cli/cliRoute'
import type { ColdStart } from '../Cli/ColdStart'
import { installMenu } from '../AppMenu/installMenu'
import { installNetworkKillSwitch } from '../Security/installNetworkKillSwitch'
import { join } from 'node:path'
import { serveBundle } from '../Security/serveBundle'
import { launchSteps } from './launchSteps'
import { logStepFailure } from './logStepFailure'
import { MAIN_LOCALE } from '../Locale/mainLocale'
import { MAIN_MODULES } from '../Legacy/mainModules'
import { runSteps } from './runSteps'
import { VAULT } from '../Vault/vault'
import { watchForBundleUpdate } from '../BundleUpdate/watchForBundleUpdate'
import { windowSteps } from './windowSteps'

// Before the menu, which is built in it.
const chooseLocale = (): string => MAIN_LOCALE.chosen(VAULT.settings()['locale'])

export function startApp(start: ColdStart): void {
  // Not steps: if the kill switch fails nothing else may run, and with no
  // bundle there is no page.
  installNetworkKillSwitch()
  serveBundle(join(__dirname, '../renderer'))
  runSteps(
    [
      ['locale', chooseLocale],
      ['menu', installMenu],
      ['sweepGitLeftovers', CLI_ROUTE.keepLeftoversSwept],
      ['registerModules', MAIN_MODULES.register],
      ['bundleUpdate', watchForBundleUpdate],
      ...windowSteps(),
      ...launchSteps(start)
    ],
    logStepFailure
  )
}
