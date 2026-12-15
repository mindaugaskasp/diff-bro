// The file the person picked, on disk. Both readers reject for a file that
// is not there.
export interface SnippetFileStore {
  readonly sizeOf: (path: string) => Promise<number>
  readonly textAt: (path: string) => Promise<string>
  readonly keepText: (path: string, text: string) => Promise<void>
}
