import { startCli } from '../../../Modules/Cli/index'
import { revisionArgument } from '../../../Modules/Merge/index'
import { EXPLICIT_LANGUAGES } from '../../../Modules/Snippets/index'
import { isContinueConfirmed } from './isContinueConfirmed'
import { launchPlace } from './launchPlace'
import { t } from '../Locale/t'

// Started at import, before the app is ready: help and a malformed command
// answer in the terminal and exit before any window exists.
export const CLI = startCli({
  translate: t,
  splitRevision: revisionArgument,
  syntaxes: EXPLICIT_LANGUAGES,
  shimPlace: () => ({ ...launchPlace(), platform: process.platform }),
  isInstallConfirmed: async () =>
    isContinueConfirmed(t('dialog.cliInstall.message'), t('dialog.cliInstall.detail'))
})
