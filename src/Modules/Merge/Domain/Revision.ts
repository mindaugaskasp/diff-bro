// A file named as git names it: a revision and a path inside the repository.
export interface Revision {
  readonly revision: string
  readonly relPath: string
}
