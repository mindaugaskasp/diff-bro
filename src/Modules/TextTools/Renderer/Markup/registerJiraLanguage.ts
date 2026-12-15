interface MonacoLanguages {
  readonly getLanguages: () => readonly { readonly id: string }[]
  readonly register: (language: { readonly id: string }) => void
  readonly setLanguageConfiguration: (id: string, configuration: object) => void
  readonly setMonarchTokensProvider: (id: string, provider: object) => void
}

// The part of Monaco this registers a language with.
export interface MonacoApi {
  readonly languages: MonacoLanguages
}

const CONFIGURATION = {
  brackets: [
    ['[', ']'],
    ['{', '}']
  ],
  autoClosingPairs: [
    { open: '[', close: ']' },
    { open: '{', close: '}' },
    { open: '{{', close: '}}' }
  ]
}

// A pragmatic Monarch tokenizer, not a parser: it colours the marks a reader
// scans for and lets the active theme map token types to colours.
const TOKENS = {
  defaultToken: '',
  tokenizer: {
    root: [
      [/^\s*h[1-6]\.\s/, 'keyword'],
      [/^\s*bq\.\s/, 'keyword'],
      [/^\s*[#*-]+\s/, 'type'],
      [/\{\{/, 'string', '@monospace'],
      [/\{[^}]*\}/, 'annotation'],
      [/\[[^\]]*\]/, 'string.link'],
      // Emphasis runs, kept tight so ordinary punctuation does not light up.
      [/\*[^*\n]+\*/, 'strong'],
      [/(^|\s)_[^_\n]+_/, 'emphasis'],
      [/(^|\s)\+[^+\n]+\+/, 'emphasis'],
      [/(^|\s)-[^-\n]+-/, 'emphasis']
    ],
    monospace: [
      [/}}/, 'string', '@pop'],
      [/[^}]+/, 'string'],
      [/}/, 'string']
    ]
  }
}

// Makes jira a language Monaco knows, so a snippet in Jira or Confluence wiki
// markup highlights instead of rendering flat.
export function registerJiraLanguage(monaco: MonacoApi): void {
  if (monaco.languages.getLanguages().some((language) => language.id === 'jira')) return
  monaco.languages.register({ id: 'jira' })
  monaco.languages.setLanguageConfiguration('jira', CONFIGURATION)
  monaco.languages.setMonarchTokensProvider('jira', TOKENS)
}
