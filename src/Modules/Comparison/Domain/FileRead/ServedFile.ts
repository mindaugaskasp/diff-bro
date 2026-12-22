// A file as a window is handed it.
interface TextFile {
  readonly path: string
  readonly name: string
  readonly content: string
  readonly encoding: string
  readonly size: number
}

// Too large to hold: only what names it. The window asks for the lines it
// shows.
interface StreamedFile {
  readonly path: string
  readonly name: string
  readonly size: number
  readonly kind: 'streamed'
}

interface SpreadsheetFile {
  readonly path: string
  readonly name: string
  readonly size: number
  readonly kind: 'spreadsheet'
  readonly sheets: unknown[]
}

export type ServedFile = TextFile | StreamedFile | SpreadsheetFile
