// A disk, by what finding a program asks of it.
export interface Files {
  readonly names: (directory: string) => string[]
  readonly isProgram: (path: string) => boolean
  // The file behind a link, or the path as it is when there is none.
  readonly realPath: (path: string) => string
}
