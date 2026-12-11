import { fileStem } from './fileStem'

export interface SnippetSource {
  readonly name?: string | undefined
  readonly content?: string | undefined
  readonly isSecret?: boolean | undefined
  readonly lang?: string | undefined
}

export type SnippetFileError = 'nothing' | 'secret' | 'empty'

export type SnippetFile =
  { readonly name: string; readonly content: string } | { readonly error: SnippetFileError }

// Only where the language id and the extension disagree: any other language
// uses its id, so a new one needs no entry.
const EXTENSIONS: ReadonlyMap<string, string> = new Map([
  ['markdown', 'md'],
  ['yaml', 'yml'],
  ['javascript', 'js'],
  ['typescript', 'ts'],
  ['python', 'py'],
  ['shell', 'sh'],
  ['curl', 'sh'],
  ['plaintext', 'txt'],
  ['mermaid', 'mmd']
])

function extensionFor(lang: string | undefined): string {
  if (lang === undefined || lang === '') return 'txt'
  return EXTENSIONS.get(lang) ?? lang
}

// A snippet as a file, named from its title. A secret one is refused: its
// promise is that the contents never land somewhere readable, and a staged file
// is plaintext on disk for as long as the copy lives.
export function snippetFile(snippet: SnippetSource | null): SnippetFile {
  if (!snippet) return { error: 'nothing' }
  if (snippet.isSecret === true) return { error: 'secret' }
  const { content = '' } = snippet
  if (content === '') return { error: 'empty' }
  return { name: `${fileStem(snippet.name, 'snippet')}.${extensionFor(snippet.lang)}`, content }
}
