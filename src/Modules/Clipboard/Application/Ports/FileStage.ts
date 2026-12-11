import type { Result } from '../../../../Shared/Kernel/Result'

export type StageError = 'empty' | 'too-large'

// A file on the clipboard is a path, so its bytes wait on disk until the paste.
export interface FileStage {
  // Answers with the staged path.
  stage(name: string, bytes: Uint8Array): Promise<Result<string, StageError>>
  // Removes everything staged, by this run and by any before it.
  sweep(): Promise<void>
}
