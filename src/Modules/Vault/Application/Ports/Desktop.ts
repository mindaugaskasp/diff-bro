// The desktop around the app, as moving the storage folder needs it.
export interface Desktop {
  // The folder picked, or null when the picker is closed.
  pickFolder(title: string): Promise<string | null>
  // The index of the button pressed.
  ask(question: object): Promise<number>
  openFolder(path: string): void
  selectFile(path: string): void
  relaunch(): void
}
