// The desktop around the app, as Sharing reaches it. Main shows every
// picker: a window never names a path.
interface FileKind {
  readonly title: string
  readonly filterName: string
  readonly extension: string
  // The name a save dialog starts with.
  readonly defaultName?: string
}

// What the person is asked before something is done in their name.
interface Question {
  readonly message: string
  readonly detail: string
  readonly confirmLabel: string
}

export interface Desktop {
  // The file picked, or null when the dialog is closed.
  pickFile(kind: FileKind): Promise<string | null>
  saveFile(kind: FileKind): Promise<string | null>
  clipboardText(): Promise<string>
  copyText(text: string): Promise<void>
  // Whether a window was handed this path: by a drop, or by a picker.
  canRead(path: unknown): boolean
  // Asked in a dialog of main's own: a window cannot answer it.
  isConfirmed(question: Question): Promise<boolean>
}
