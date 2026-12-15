import { app } from 'electron'
import { CLI } from './cli'
import type { ColdStart } from './ColdStart'
import { t } from '../Locale/t'
import { VAULT } from '../Vault/vault'

type Launch = ReturnType<typeof CLI.parse>

// `new snippet` is asked for here, in the CLI process, before the lock decides
// whether this is the app or a messenger for one already running.
export async function askForDraft({ command }: Launch): Promise<ColdStart> {
  if (command?.name !== 'new-snippet') return { command, draftPath: null }
  const draft = await CLI.askForDraft(command.flags, () => VAULT.storeText('snippets'))
  if (draft === null) {
    process.stderr.write(`${t('cliPrompt.nothingToSave')}\n`)
    app.exit(1)
    return { command: { ...command, draft }, draftPath: null }
  }
  // Via a file, never the single-instance payload: Chromium's POSIX singleton
  // mis-sizes that buffer, and a body above U+00FF killed the app it reached.
  const draftPath = CLI.stageDraft(draft)
  process.stdout.write(`${CLI.handoffLine(draft)}\n`)
  return { command: { ...command, draft }, draftPath }
}
