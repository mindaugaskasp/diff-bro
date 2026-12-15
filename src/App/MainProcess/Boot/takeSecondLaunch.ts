import { app } from 'electron'
import { CLI } from '../Cli/cli'
import { CLI_ROUTE } from '../Cli/cliRoute'
import { ensureMainWindow } from '../Window/ensureMainWindow'
import { fieldOf } from '../Legacy/fieldOf'
import { logCli } from '../Cli/logCli'

// A different build launched over this one: there is no auto-updater, so the
// running app relaunches from its replaced bundle rather than keep a stale UI.
function isOtherBuild(handed: unknown): boolean {
  const version = fieldOf(handed, 'version')
  return Boolean(version) && version !== app.getVersion()
}

// A `diffbro …` launch is a second instance: the lock hands its argv and cwd
// here, and the command runs in this app.
export function takeSecondLaunch(
  ...[, argv, cwd, handed]: [unknown, readonly string[], string, unknown]
): void {
  logCli('second launch received', { args: argv.length })
  if (isOtherBuild(handed)) {
    app.relaunch()
    app.exit(0)
    return
  }
  ensureMainWindow()
  // Typed in the other process, so it arrives as a file beside argv.
  const draft = CLI.takeDraft(fieldOf(handed, 'draftPath'))
  CLI_ROUTE.routeCliArgv(argv, cwd, draft ? { name: 'new-snippet', draft } : null)
}
