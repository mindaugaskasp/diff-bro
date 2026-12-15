// The one file that knows where git's vocabulary lives: the argument vectors
// main may run, the revisions and paths it lets through, and reading a file
// out of a revision. The suites beside it are frozen through the conversion;
// only these bindings move.
import { RevisionFileService } from '../../../src/Modules/Merge/Application/RevisionFileService'
import { blobVector } from '../../../src/Modules/Merge/Domain/Git/blobVector'
import { branchNameVector } from '../../../src/Modules/Merge/Domain/Git/branchNameVector'
import { gitEnvironment as moduleEnvironment } from '../../../src/Modules/Merge/Domain/Git/gitEnvironment'
import { HARDENING as MODULE_HARDENING } from '../../../src/Modules/Merge/Domain/Git/hardening'
import { isRevisionSide as moduleIsRevisionSide } from '../../../src/Modules/Merge/Domain/Revision/isRevisionSide'
import { isSafeRevision as moduleIsSafeRevision } from '../../../src/Modules/Merge/Domain/Revision/isSafeRevision'
import { nulPaths as moduleNulPaths } from '../../../src/Modules/Merge/Domain/Git/nulPaths'
import { pathInRepositoryVector } from '../../../src/Modules/Merge/Domain/Git/pathInRepositoryVector'
import { repositoryRootVector } from '../../../src/Modules/Merge/Domain/Git/repositoryRootVector'
import { resolveRevisionVector } from '../../../src/Modules/Merge/Domain/Git/resolveRevisionVector'
import { revisionArgument as moduleRevisionArgument } from '../../../src/Modules/Merge/Domain/Revision/revisionArgument'
import { REVISION_ERROR_KEYS as MODULE_ERROR_KEYS } from '../../../src/Modules/Merge/Domain/Revision/revisionErrorKeys'
import { stageVector } from '../../../src/Modules/Merge/Domain/Git/stageVector'
import { unmergedVector } from '../../../src/Modules/Merge/Domain/Git/unmergedVector'
import { GitGateway } from '../../../src/Modules/Merge/Infrastructure/GitGateway'

type Fields = Readonly<Record<string, unknown>>

// Flags every invocation carries, so a repository's own config runs nothing.
export const HARDENING: readonly string[] = MODULE_HARDENING

export function isSafeRevision(revision: unknown): boolean {
  return moduleIsSafeRevision(revision)
}

// The vector, or why none is made.
function vectorOr(make: () => string[]): string[] | { refusal: string } {
  try {
    return make()
  } catch (fault) {
    return { refusal: fault instanceof Error ? fault.message : String(fault) }
  }
}

export const vectors = {
  repositoryRoot: (): string[] => repositoryRootVector(),
  listUnmerged: (): string[] => unmergedVector(),
  pathInRepository: (file: string): string[] => pathInRepositoryVector(file),
  resolveRevision: (revision: unknown): string[] | { refusal: string } =>
    vectorOr(() => resolveRevisionVector(revision)),
  stageOf: (stage: unknown, path: unknown): string[] | { refusal: string } =>
    vectorOr(() => stageVector(stage, path)),
  branchName: (ref: unknown): string[] | { refusal: string } =>
    vectorOr(() => branchNameVector(ref)),
  blobOf: (revision: unknown, path: unknown): string[] | { refusal: string } =>
    vectorOr(() => blobVector(revision, path))
}

// The fields of git's NUL-terminated output.
export function nulPaths(stdout: unknown): string[] {
  return moduleNulPaths(stdout as string | null | undefined)
}

// The environment an invocation gets, from the one the app was launched in.
export function gitEnvironment(inherited?: Record<string, string | undefined>): Fields {
  return { ...moduleEnvironment(inherited ?? process.env) }
}

// `revision:path` as a command-line argument, or null for an ordinary path.
export function revisionArgument(argument: unknown): { revision: string; relPath: string } | null {
  return moduleRevisionArgument(argument)
}

export function isRevisionSide(side: unknown): boolean {
  return moduleIsRevisionSide(side)
}

export const REVISION_ERROR_KEYS: Readonly<Record<string, string>> = MODULE_ERROR_KEYS

export interface LoadedFile {
  readonly path: null
  readonly name: string
  readonly content: string
}

// A file as it stood at a revision, read from the repository holding a folder.
export async function fileAt(
  side: { revision: string; relPath: string },
  folder: string
): Promise<{ file: LoadedFile } | { refusal: string }> {
  const answer = await new RevisionFileService(new GitGateway()).fileAt(side, folder)
  return answer.file ? { file: answer.file } : { refusal: answer.error }
}

export interface Ran {
  readonly isDone: boolean
  readonly output: string
  readonly complaint: string
}

export function ranGit(vector: string[], folder: string): Promise<Ran> {
  return new GitGateway().run(vector, folder)
}

export async function ranGitBytes(
  vector: string[],
  folder: string
): Promise<{ isDone: boolean; bytes: Buffer }> {
  const { isDone, bytes } = await new GitGateway().runBytes(vector, folder)
  return { isDone, bytes: Buffer.from(bytes) }
}
