// A worker thread, by the little a workbook read asks of one. Node's Worker
// fits it as it is.
export interface WorkbookThread {
  on(event: 'message' | 'error' | 'exit', hear: (told: unknown) => void): unknown
  postMessage(message: unknown, transfer: readonly ArrayBuffer[]): void
  terminate(): unknown
}
