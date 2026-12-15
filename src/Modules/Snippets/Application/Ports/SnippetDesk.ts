// What a file dialog is shown with.
export interface FileKind {
  readonly title: string
  readonly filterName: string
  readonly extension: string
  readonly defaultName?: string
}

// The person's own choice of a file: a path, or null when the dialog was
// closed.
export interface SnippetDesk {
  readonly pickFile: (kind: FileKind) => Promise<string | null>
  readonly saveFile: (kind: FileKind) => Promise<string | null>
}
