import { blobVector } from '../Domain/Git/blobVector'
import { repositoryRootVector } from '../Domain/Git/repositoryRootVector'
import { resolveRevisionVector } from '../Domain/Git/resolveRevisionVector'
import type { Revision } from '../Domain/Revision/Revision'
import type { Git } from './Ports/Git'

// A file handed over loaded, not staged on disk: a staged copy would have to
// live where a window may read, and would outlive the comparison.
interface LoadedFile {
  readonly path: null
  readonly name: string
  readonly content: string
}

type Refusal = 'not-a-repo' | 'no-such-revision' | 'not-in-revision'
export type RevisionFile =
  | { readonly file: LoadedFile; readonly error?: never }
  | { readonly error: Refusal; readonly file?: never }

const nameOf = (relPath: string): string => relPath.slice(relPath.lastIndexOf('/') + 1)

// A `revision:path` side of a comparison, read straight out of the
// repository. Only main talks to git.
export class RevisionFileService {
  public constructor(private readonly git: Git) {}

  public async fileAt(side: Revision, folder: string): Promise<RevisionFile> {
    const root = (await this.git.run(repositoryRootVector(), folder)).output.trim()
    if (root === '') return { error: 'not-a-repo' }
    const resolved = await this.git.run(resolveRevisionVector(side.revision), root)
    if (!resolved.isDone) return { error: 'no-such-revision' }
    const blob = await this.git.run(blobVector(side.revision, side.relPath), root)
    if (!blob.isDone) return { error: 'not-in-revision' }
    // Named for its revision, so two sides of one file are told apart.
    const name = `${nameOf(side.relPath) || 'file'} @ ${side.revision}`
    return { file: { path: null, name, content: blob.output } }
  }
}
