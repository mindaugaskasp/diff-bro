import { isDraft } from '../../../Modules/Cli/renderer'
import type { CommandStores } from '../Command/CommandStores'
import { compareFromCli } from './compareFromCli'
import { fieldOf } from '../WindowApi/fieldOf'
import { isMergeShown } from '../Merge/isMergeShown'
import { openRouteFor } from '../Comparison/openRouteFor'

type CliCommand = (stores: CommandStores, launch: object) => unknown

interface CliRow {
  readonly name: string
  readonly run: CliCommand
}

const filesOf = (found: unknown): readonly unknown[] => (Array.isArray(found) ? found : [])

const pathsOf = (found: unknown): readonly string[] | undefined => {
  const paths = filesOf(found)
  return paths.every((path) => typeof path === 'string') ? paths : undefined
}

// The `diffbro …` launches main forwards, by name.
const LAUNCHES: readonly CliRow[] = [
  {
    name: 'create-snippet',
    run: ({ snippets }: CommandStores): void => {
      snippets.startNewSnippetFrom('', 'auto')
    }
  },
  {
    name: 'clipboard-save',
    run: ({ diff }: CommandStores, launch: object): unknown =>
      diff.saveClipboardSnippet(fieldOf(launch, 'text'))
  },
  // Every question was answered in the terminal, so it is saved outright.
  {
    name: 'new-snippet',
    run: ({ snippets }: CommandStores, launch: object): unknown => {
      const draft = fieldOf(launch, 'draft')
      return isDraft(draft) ? snippets.create(draft) : undefined
    }
  },
  {
    name: 'merge',
    run: ({ merge, conflicts }: CommandStores, launch: object): void => {
      if (!isMergeShown(launch)) return
      conflicts.begin(launch)
      merge.begin(launch)
    }
  },
  {
    name: 'compare',
    run: (stores: CommandStores, launch: object): unknown =>
      compareFromCli(
        stores,
        filesOf(fieldOf(launch, 'files')),
        fieldOf(launch, 'transient') === true
      )
  },
  // Opened from Finder or Explorer.
  {
    name: 'open-with',
    run: ({ diff, tabs, openWith }: CommandStores, launch: object): unknown =>
      openRouteFor({ diff, tabs, openWith }).openFromCli(pathsOf(fieldOf(launch, 'files')))
  },
  // A double-clicked key or sealed diff takes the flow a dropped one does.
  {
    name: 'add-trusted-key',
    run: ({ share }: CommandStores, launch: object): unknown => {
      const path = fieldOf(launch, 'path')
      return typeof path === 'string' ? share.receiveDroppedKey(path) : undefined
    }
  },
  {
    name: 'import-shared-diff',
    run: ({ share }: CommandStores, launch: object): unknown => {
      const path = fieldOf(launch, 'path')
      return typeof path === 'string' ? share.receiveDroppedDiff(path) : undefined
    }
  },
  // The passphrase is asked here: the bundle is assembled in the renderer.
  {
    name: 'backup',
    run: ({ configBackup }: CommandStores, launch: object): void => {
      const path = fieldOf(launch, 'path')
      configBackup.$patch({ pendingPath: typeof path === 'string' ? path : null })
      configBackup.open('backup')
    }
  }
]

export const CLI_COMMANDS: ReadonlyMap<string, CliCommand> = new Map(
  LAUNCHES.map((row) => [row.name, row.run])
)
