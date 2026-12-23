import { app, clipboard } from 'electron'
import { resolve } from 'node:path'
import { REVISION_ERROR_KEYS, isRevisionSide } from '../../../Modules/Merge/index'
import { BACKUP_ARCHIVE } from '../Backup/backupArchive'
import { CLI } from './cli'
import { CLI_DELIVERY } from './cliDelivery'
import { COMPARISON } from '../Comparison/comparison'
import { ensureMainWindow } from '../Window/ensureMainWindow'
import { fieldOf } from '../Legacy/fieldOf'
import { MERGE } from '../Merge/merge'
import { t } from '../Locale/t'

type Command = NonNullable<ReturnType<typeof CLI.parse>['command']>
type Compare = Extract<Command, { name: 'compare' }>
type Side = Compare['files'][number]
type Resolution = { readonly files: readonly unknown[] } | { readonly refusal: string }

const REFUSAL_KEYS: ReadonlyMap<string, string> = new Map(Object.entries(REVISION_ERROR_KEYS))

const tell = (key: string): void => {
  process.stderr.write(`${t(key)}\n`)
}

const vouchFor = (files: readonly unknown[]): void => {
  for (const file of files) COMPARISON.allowPath(file)
}

const folderOf = (cwd: unknown): string =>
  typeof cwd === 'string' && cwd !== '' ? cwd : process.cwd()

// Vouched for here like every other path the app is handed.
function routeOpenWith(files: unknown): void {
  const named = (Array.isArray(files) ? files : []).filter(
    (file): file is string => typeof file === 'string' && file.trim() !== ''
  )
  if (named.length === 0) return
  vouchFor(named)
  CLI_DELIVERY.deliver(CLI.ownFile(named) ?? { name: 'open-with', files: named })
}

// Unpackaged, argv[1] is the entry script: read as a document it opened the
// app's own source. Packaged there is none, so the first path is the file.
const entryScript = (): string | null | undefined => (app.isPackaged ? null : process.argv[1])

// argv carrying only paths, which the parser cannot read.
function isOpenWith(argv: unknown, cwd: unknown): boolean {
  const parsed = CLI.openWith(argv, entryScript())
  if (parsed?.name !== 'open-with') return false
  routeOpenWith(parsed.files.map((path) => resolve(folderOf(cwd), path)))
  return true
}

async function resolvedFiles(
  [side, ...rest]: readonly Side[],
  folder: string,
  found: readonly unknown[] = []
): Promise<Resolution> {
  if (side === undefined) return { files: found }
  if (!isRevisionSide(side)) return resolvedFiles(rest, folder, [...found, side])
  const read = await MERGE.fileAt(side, folder)
  if (read.error !== undefined) {
    return { refusal: REFUSAL_KEYS.get(read.error) ?? 'cliErrors.not-a-repo' }
  }
  return resolvedFiles(rest, folder, [...found, read.file])
}

// Each `revision:path` side becomes a real file before the renderer hears of
// the command, so nothing downstream has to know git was involved.
function deliverResolved(command: Compare, cwd: unknown): void {
  resolvedFiles(command.files, folderOf(cwd))
    .then((resolution) => {
      if ('refusal' in resolution) {
        tell(resolution.refusal)
        return
      }
      vouchFor(resolution.files)
      CLI_DELIVERY.deliver({ ...command, files: resolution.files })
    })
    // A path the fence refuses throws: without this it opened nothing, said
    // nothing, and landed in the crash log instead.
    .catch(() => {
      tell('cliErrors.refused')
    })
}

// A mergetool launch: the window is shown the merge, or the terminal is told
// why not. A file already answered releases its launcher and shows nothing.
async function showMerge(merged: string): Promise<void> {
  const launched = await MERGE.launch(merged)
  if (launched.kind === 'shown') CLI_DELIVERY.deliver(launched.shown)
  if (launched.kind === 'refused') tell(launched.key)
}

function routeCompare(command: Compare, cwd: unknown): void {
  if (command.files.some(isRevisionSide)) {
    deliverResolved(command, cwd)
    return
  }
  vouchFor(command.files)
  CLI_DELIVERY.deliver(command)
}

// The verbs that need something done before, or instead of, telling the renderer.
const ROUTED_HERE: ReadonlyMap<string, (command: Command) => void> = new Map([
  [
    'raise',
    (): void => {
      ensureMainWindow()?.focus()
    }
  ],
  [
    'merge',
    (command: Command): void => {
      void showMerge(String(fieldOf(command, 'merged')))
    }
  ],
  [
    'backup',
    (command: Command): void => {
      BACKUP_ARCHIVE.holdTarget(String(fieldOf(command, 'path')))
      CLI_DELIVERY.deliver(command)
    }
  ],
  [
    'clipboard-save',
    (command: Command): void => {
      void clipboard.readText().then((text) => {
        CLI_DELIVERY.deliver({ ...command, text })
      })
    }
  ]
])

function routeCommand(command: Command | null, cwd: unknown): void {
  if (command === null) return
  if (command.name === 'compare') {
    routeCompare(command, cwd)
    return
  }
  if (command.name === 'open-with') {
    routeOpenWith(command.files)
    return
  }
  const routed = ROUTED_HERE.get(command.name)
  if (routed) routed(command)
  else CLI_DELIVERY.deliver(command)
}

const isNewSnippet = (carried: unknown): carried is { readonly name: 'new-snippet' } =>
  fieldOf(carried, 'name') === 'new-snippet'

// Only `new snippet`, whose typed answers cannot be re-derived from argv, is
// routed as the launching process built it. Everything else is parsed again
// here, the one place a path is resolved against the shell's own folder.
function routeCliArgv(argv: unknown, cwd?: unknown, carried?: unknown): void {
  if (isNewSnippet(carried)) {
    CLI_DELIVERY.deliver(carried)
    return
  }
  const parsed = CLI.parse(argv, (path) => resolve(folderOf(cwd), path))
  // Before the error is reported and before a no-op launch is dropped: both
  // are what an "Open with" hand-off looks like to the parser.
  if (!parsed.command && isOpenWith(argv, cwd)) return
  if (parsed.error) {
    process.stderr.write(`${parsed.error}\n`)
    return
  }
  routeCommand(parsed.command, cwd)
}

// The launcher's copies of git's own files have no other owner. Swept on quit
// as well as launch: a crash skips will-quit, and these are repo file contents.
function keepLeftoversSwept(): void {
  MERGE.sweepLeftovers()
  app.on('will-quit', () => {
    MERGE.sweepLeftovers()
  })
}

// Electron glue over the Cli module: a launch's argv becomes one message for the renderer.
export const CLI_ROUTE = {
  routeOpenWith,
  routeCliArgv,
  rendererReady: CLI_DELIVERY.rendererReady,
  keepLeftoversSwept
}
