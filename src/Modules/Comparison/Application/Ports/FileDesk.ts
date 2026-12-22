// What a save dialog is shown with: main decides the name and the
// extension, a window only names a format.
export interface ExportTarget {
  readonly titleKey: string
  readonly defaultPath: string
  readonly filters: readonly { readonly name: string; readonly extensions: readonly string[] }[]
}

// The person, and what of the window's surroundings a read needs. The
// caller is whatever the host says asked: dialogs open over its window.
export interface FileDesk {
  // A path, or null when the dialog was closed.
  readonly pickFile: (side: unknown, caller: unknown) => Promise<string | null>
  // Every path of a dialog that takes several, none when it was closed.
  readonly pickFiles: (caller: unknown) => Promise<string[]>
  readonly saveFile: (target: ExportTarget, caller: unknown) => Promise<string | null>
  readonly isLargeLoadConfirmed: (
    large: { readonly name: string; readonly megabytes: string },
    caller: unknown
  ) => Promise<boolean>
  // Tells the asking window its file is being read, so the pane can say so.
  readonly announceReading: (caller: unknown) => void
  // The files a file manager put on the clipboard.
  readonly clipboardPaths: () => Promise<string[]>
  // Whether the asking window's page just had the person's own paste key
  // press, seen by main as input, never as a request. Spent once asked.
  readonly isPasteGesture: (caller: unknown) => boolean
  // The size limit the person set for a file type, as it was kept.
  readonly sizeLimitMb: (fileType: string) => unknown
  readonly exportTarget: (format: unknown, name: unknown) => ExportTarget | null
}
