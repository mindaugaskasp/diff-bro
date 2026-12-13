import { languageForName } from '../Language/languageForName'

export interface OpenedFile {
  readonly path: string
  readonly name: string
  readonly content: string
}

export interface OpenedDraft {
  readonly id: null
  readonly initialName: string
  readonly initialContent: string
  readonly initialLanguage: string
  readonly initialTags: string[]
  readonly openedPath: string
  // The folder it was opened from.
  readonly openedFrom: string
}

// The unsaved snippet a file opened on its own becomes. Its syntax is its
// extension's where the picker offers that language, and is left to
// detection otherwise.
export function openedFileDraft(file: OpenedFile, offered: readonly string[]): OpenedDraft {
  const language = languageForName(file.name) ?? ''
  return {
    id: null,
    initialName: file.name,
    initialContent: file.content,
    initialLanguage: offered.includes(language) ? language : 'auto',
    initialTags: [],
    openedPath: file.path,
    openedFrom: file.path.replace(/[\\/][^\\/]*$/u, '')
  }
}
