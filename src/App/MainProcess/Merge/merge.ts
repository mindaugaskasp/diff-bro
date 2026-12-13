import { tmpdir } from 'node:os'
import { startMerge } from '../../../Modules/Merge/index'
import { isContinueConfirmed } from '../Cli/isContinueConfirmed'
import { launchPlace } from '../Cli/launchPlace'
import { t } from '../Locale/t'

// Git's side of the app: a mergetool run, a file read out of a revision, and
// registering as git's tool, which asks first.
export const MERGE = startMerge({
  installing: () => {
    const { exePath, entryPath, home } = launchPlace()
    return { home, platform: process.platform, executable: exePath, entry: entryPath }
  },
  isRegisterConfirmed: async () =>
    isContinueConfirmed(t('dialog.gitRegister.message'), t('dialog.gitRegister.detail')),
  leftoversFolder: () => tmpdir()
})
