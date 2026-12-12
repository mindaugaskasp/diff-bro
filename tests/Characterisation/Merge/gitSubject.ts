// The one file that knows where git's vocabulary lives: the argument vectors
// main may run, the revisions and paths it lets through, and reading a file
// out of a revision. The suites beside it are frozen through the conversion;
// only these bindings move.
import {
  REVISION_ERROR_KEYS as LEGACY_ERROR_KEYS,
  fileAtRevision,
  isRevisionSide as legacyIsRevisionSide
} from '../../../src/main/gitCliFiles.js'
import {
  HARDENING as LEGACY_HARDENING,
  gitEnv,
  isSafeRevision as legacyIsSafeRevision,
  readBlobArgs,
  readStageArgs,
  repoPathOfArgs,
  repoRootArgs,
  resolveRevisionArgs,
  revisionNameArgs,
  runGitBytesIn,
  runGitIn,
  splitNulPaths,
  unmergedArgs
} from '../../../src/main/gitRepo.js'
import { splitRevisionArg } from '../../../src/main/gitRevisionArg.js'

type Fields = Readonly<Record<string, unknown>>
type Loose = (...given: readonly unknown[]) => unknown

// Flags every invocation carries, so a repository's own config runs nothing.
export const HARDENING: readonly string[] = LEGACY_HARDENING

export function isSafeRevision(revision: unknown): boolean {
  return legacyIsSafeRevision(revision)
}

// The vector, or why none is made.
function vectorOr(make: Loose, ...given: readonly unknown[]): string[] | { refusal: string } {
  try {
    return make(...given) as string[]
  } catch (fault) {
    return { refusal: fault instanceof Error ? fault.message : String(fault) }
  }
}

export const vectors = {
  repositoryRoot: (): string[] => repoRootArgs(),
  listUnmerged: (): string[] => unmergedArgs(),
  pathInRepository: (file: string): string[] => repoPathOfArgs(file) as string[],
  resolveRevision: (revision: unknown): string[] | { refusal: string } =>
    vectorOr(resolveRevisionArgs as Loose, revision),
  stageOf: (stage: unknown, path: unknown): string[] | { refusal: string } =>
    vectorOr(readStageArgs as Loose, stage, path),
  branchName: (ref: unknown): string[] | { refusal: string } =>
    vectorOr(revisionNameArgs as Loose, ref),
  blobOf: (revision: unknown, path: unknown): string[] | { refusal: string } =>
    vectorOr(readBlobArgs as Loose, revision, path)
}

// The fields of git's NUL-terminated output.
export function nulPaths(stdout: unknown): string[] {
  return (splitNulPaths as Loose)(stdout) as string[]
}

// The environment an invocation gets, from the one the app was launched in.
export function gitEnvironment(inherited?: Record<string, string | undefined>): Fields {
  return { ...(inherited === undefined ? gitEnv() : gitEnv(inherited)) }
}

// `revision:path` as a command-line argument, or null for an ordinary path.
export function revisionArgument(argument: unknown): { revision: string; relPath: string } | null {
  return splitRevisionArg(argument)
}

export function isRevisionSide(side: unknown): boolean {
  return (legacyIsRevisionSide as Loose)(side) as boolean
}

export const REVISION_ERROR_KEYS: Readonly<Record<string, string>> = LEGACY_ERROR_KEYS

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
  const answer = (await fileAtRevision(side, folder)) as Fields
  const refusal = answer['error']
  return typeof refusal === 'string' ? { refusal } : { file: answer['file'] as LoadedFile }
}

export interface Ran {
  readonly isDone: boolean
  readonly output: string
  readonly complaint: string
}

export async function ranGit(vector: string[], folder: string): Promise<Ran> {
  const { ok: isDone, stdout, error } = await runGitIn(vector, folder)
  return { isDone, output: stdout, complaint: error }
}

export async function ranGitBytes(
  vector: string[],
  folder: string
): Promise<{ isDone: boolean; bytes: Buffer }> {
  const { ok: isDone, stdout } = await runGitBytesIn(vector, folder)
  return { isDone, bytes: stdout }
}
