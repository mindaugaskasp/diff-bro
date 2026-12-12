// The machine the launchers are installed on, and what they launch.
interface Installing {
  readonly home: string
  readonly platform: string
  readonly localFolder?: string | undefined
  readonly executable: string
  // The app's entry, unpackaged: the executable is then Electron itself.
  readonly entry: string | null
}

export interface MergePorts {
  readonly installing: () => Installing
  // Asked in main, of the person, before anything is put outside the app.
  readonly isRegisterConfirmed: () => Promise<boolean>
  // The folder the diff launcher makes its copies in.
  readonly leftoversFolder: () => string
}
