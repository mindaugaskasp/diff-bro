// A Monaco that records what the window's setup asks of it.
export interface MonacoRecord {
  readonly known: string[]
  readonly registered: string[]
  readonly grammars: Map<string, unknown>
  readonly configurations: Map<string, unknown>
  readonly models: string[]
  readonly disposed: string[]
  readonly keyRules: unknown[]
  readonly htmlModes: unknown[]
}

export const MONACO_RECORD: MonacoRecord = {
  known: [],
  registered: [],
  grammars: new Map(),
  configurations: new Map(),
  models: [],
  disposed: [],
  keyRules: [],
  htmlModes: []
}

export function resetMonacoRecord(known: readonly string[]): void {
  MONACO_RECORD.known.splice(0, Infinity, ...known)
  for (const kept of [
    MONACO_RECORD.registered,
    MONACO_RECORD.models,
    MONACO_RECORD.disposed,
    MONACO_RECORD.keyRules,
    MONACO_RECORD.htmlModes
  ])
    kept.splice(0)
  MONACO_RECORD.grammars.clear()
  MONACO_RECORD.configurations.clear()
}

const HTML_MODES = { completionItems: true, hovers: true, documentSymbols: true }

export const fakeMonaco = {
  languages: {
    ['getLanguages']: (): { id: string }[] => MONACO_RECORD.known.map((id) => ({ id })),
    register: ({ id }: { id: string }): void => {
      MONACO_RECORD.registered.push(id)
      MONACO_RECORD.known.push(id)
    },
    setMonarchTokensProvider: (id: string, grammar: unknown): void => {
      MONACO_RECORD.grammars.set(id, grammar)
    },
    setLanguageConfiguration: (id: string, configuration: unknown): void => {
      MONACO_RECORD.configurations.set(id, configuration)
    }
  },
  editor: {
    createModel: (_text: string, id: string): { dispose: () => void } => {
      MONACO_RECORD.models.push(id)
      return {
        dispose: (): void => {
          MONACO_RECORD.disposed.push(id)
        }
      }
    },
    addKeybindingRules: (rules: unknown[]): void => {
      MONACO_RECORD.keyRules.push(...rules)
    }
  },
  KeyCode: { F1: 59, F7: 65, KeyP: 46 },
  KeyMod: { CtrlCmd: 2048, Shift: 1024 },
  html: {
    htmlDefaults: {
      modeConfiguration: HTML_MODES,
      setModeConfiguration: (modes: unknown): void => {
        MONACO_RECORD.htmlModes.push(modes)
      }
    }
  }
}
