import { app } from 'electron'
import { CLI } from './cli'

type Launch = ReturnType<typeof CLI.parse>

// Unpackaged, argv[1] is the entry script, not a file to open.
const entryScript = (): string | null | undefined => (app.isPackaged ? null : process.argv[1])

// Paths with no verb are an "Open with", not a broken command.
function isBrokenCommand(error: string | null): error is string {
  if (error === null || error === '') return false
  return CLI.openWith(process.argv, entryScript()) === null
}

// `diffbro help` and a malformed command print and exit before any window is
// made and before the single-instance lock is touched, so asking what a
// command does never raises the app over what you were doing.
export function answerInTerminal({ command, error }: Launch): void {
  if (command?.name === 'help') {
    const { text, isKnown } = CLI.help(command.topic)
    process.stdout.write(`${text}\n`)
    app.exit(isKnown ? 0 : 1)
    return
  }
  if (!isBrokenCommand(error)) return
  process.stderr.write(`${error}\n\n${CLI.usage()}\n`)
  app.exit(1)
}
