import type { CommandRow } from './CommandRow'
import type { CommandStores } from './CommandStores'

const PANELS = ['base64', 'json', 'xml', 'hash', 'regex', 'uuid', 'jwt', 'epoch', 'url', 'lines']

// Each tool panel by its action; Encrypt/Decrypt is a dialog of its own.
export const TOOL_COMMANDS: readonly CommandRow[] = [
  ...PANELS.map((tool): CommandRow => ({
    action: `tools-${tool}`,
    run: ({ ui: shell }: CommandStores): void => {
      shell.$patch({ textTool: tool })
    }
  })),
  {
    action: 'tools-palette',
    run: ({ ui: shell }: CommandStores): void => {
      shell.openToolsPalette()
    }
  },
  {
    action: 'tools-crypt',
    run: ({ ui: shell }: CommandStores): void => {
      shell.$patch({ ['showCryptDialog']: true })
    }
  }
]
