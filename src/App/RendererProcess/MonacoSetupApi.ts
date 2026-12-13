// A rule taking a key back from every editor.
export interface KeyRule {
  readonly keybinding: number
  readonly command: null
}

// The part of Monaco the window's setup reaches.
export interface MonacoSetupApi {
  readonly languages: {
    ['getLanguages'](): readonly { readonly id: string }[]
    register(language: { readonly id: string }): void
    ['setLanguageConfiguration'](id: string, configuration: object): void
    ['setMonarchTokensProvider'](id: string, provider: object): void
  }
  readonly editor: {
    createModel(text: string, id: string): { dispose(): void }
    readonly addKeybindingRules?: (rules: KeyRule[]) => void
  }
  readonly KeyCode: { readonly F1: number; readonly F7: number; readonly KeyP: number }
  readonly KeyMod: { readonly CtrlCmd: number; readonly Shift: number }
  readonly html: {
    readonly htmlDefaults: {
      readonly modeConfiguration: object
      setModeConfiguration(modes: object): void
    }
  }
}

type WorkerClass = new () => Worker

// A worker per language family; the editor's serves the rest.
export interface MonacoWorkers {
  readonly editor: WorkerClass
  readonly json: WorkerClass
  readonly css: WorkerClass
  readonly html: WorkerClass
  readonly ts: WorkerClass
}
