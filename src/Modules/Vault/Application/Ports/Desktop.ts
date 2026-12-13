// A native question, under Electron's own names.
interface Question {
  readonly type: 'question'
  readonly buttons: string[]
  readonly defaultId: number
  readonly cancelId: number
  readonly message: string
  readonly detail: string
}

// The desktop around the app, as moving the storage folder needs it.
export interface Desktop {
  // The folder picked, or null when the picker is closed.
  pickFolder(title: string): Promise<string | null>
  // The index of the button pressed.
  ask(question: Question): Promise<number>
  openFolder(path: string): void
  selectFile(path: string): void
  relaunch(): void
}
