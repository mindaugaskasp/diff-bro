import type { LoadedFile } from '../../Domain/Adapter/LoadedFile'

// A side as it was loaded, or what main said in place of one.
export interface LoadedSide extends LoadedFile {
  readonly name: string
  readonly path?: string | null | undefined
  readonly content?: unknown
  readonly sheets?: unknown
  // Why main could not serve the file, and its wording where it has one.
  readonly error?: string | undefined
  readonly message?: string | undefined
  // The snippet a side came from.
  readonly snippetId?: string | undefined
  // The app reformatted it: what the file held then is kept beside it, as
  // what a change on disk is measured against.
  readonly ['edited']?: boolean | undefined
  readonly diskContent?: unknown
}
