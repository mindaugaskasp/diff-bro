// A file inside the repository as it stood at a revision. Main reads it later,
// because only main may talk to git.
export interface Revision {
  readonly revision: string
  readonly relPath: string
}
