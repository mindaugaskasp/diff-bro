import { CLI_ROUTE } from './cliRoute'
import type { ColdStart } from './ColdStart'
import { installMenu } from './installMenu'
import { installNetworkKillSwitch } from './installNetworkKillSwitch'
import { launchSteps } from './launchSteps'
import { logStepFailure } from './logStepFailure'
import { MAIN_LOCALE } from './mainLocale'
import { MAIN_MODULES } from './mainModules'
import { runSteps } from './runSteps'
import { VAULT } from './vault'
import { watchForBundleUpdate } from './watchForBundleUpdate'
import { windowSteps } from './windowSteps'

// Before the menu, which is built in it.
const chooseLocale = (): string => MAIN_LOCALE.chosen(VAULT.settings()['locale'])

export function startApp(start: ColdStart): void {
  // Not a step: if the kill switch fails, nothing else may run.
  installNetworkKillSwitch()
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
