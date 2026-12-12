// A file as a window is handed it.
export interface TextFile {
  readonly path: string
  readonly name: string
  readonly content: string
  readonly encoding: string
  readonly size: number
}

// Too large to hold: only what names it. The window asks for the lines it
// shows.
export interface StreamedFile {
  readonly path: string
  readonly name: string
  readonly size: number
  readonly kind: 'streamed'
}

export interface SpreadsheetFile {
  readonly path: string
  readonly name: string
  readonly size: number
  readonly kind: 'spreadsheet'
  readonly sheets: unknown[]
}

export type ServedFile = TextFile | StreamedFile | SpreadsheetFile

// Why a file was not served, and what is known of it.
export interface ReadRefusal {
  readonly code: 'not-permitted' | 'unreadable' | 'binary' | 'xlsx'
  readonly name?: string
  readonly path?: string
  readonly message?: string
}
