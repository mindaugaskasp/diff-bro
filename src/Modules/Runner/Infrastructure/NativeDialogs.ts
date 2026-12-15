// Electron's own dialogs, over the window a request came from.
export interface NativeDialogs {
  // Answers with the index of the button pressed; the first is the cancel.
  choice(
    caller: unknown,
    question: {
      readonly message: string
      readonly detail: string
      readonly buttons: readonly string[]
    }
  ): Promise<number>
  // Main's own file picker; null for a cancel.
  pickedFile(caller: unknown, title: string): Promise<string | null>
}
