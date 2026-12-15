// The files a comparison reads and the one it writes. The readers reject
// for a path that is gone or is no file.
export interface FileStore {
  readonly sizeOf: (path: string) => Promise<number>
  readonly isFile: (path: string) => Promise<boolean>
  readonly bytesAt: (path: string) => Promise<Uint8Array>
  readonly keepText: (path: string, text: string) => Promise<void>
}
