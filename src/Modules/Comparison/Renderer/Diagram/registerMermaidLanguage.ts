import { MERMAID_KEYWORDS } from '../../Domain/Diagram/mermaidKeywords'

interface MonacoLanguages {
  ['getLanguages'](): readonly { readonly id: string }[]
  register(language: { readonly id: string }): void
  ['setLanguageConfiguration'](id: string, configuration: object): void
  ['setMonarchTokensProvider'](id: string, provider: object): void
}

// The part of Monaco this registers a language with.
export interface MermaidMonaco {
  readonly languages: MonacoLanguages
}

// The structural words a reader scans a diagram for, across its types.
const STRUCTURE = [
  'subgraph',
  'end',
  'direction',
  'participant',
  'actor',
  'note',
  'over',
  'left',
  'right',
  'of',
  'loop',
  'alt',
  'opt',
  'par',
  'and',
  'else',
  'rect',
  'critical',
  'break',
  'activate',
  'deactivate',
  'class',
  'state',
  'title',
  'section',
  'click',
  'call',
  'link',
  'style',
  'classDef',
  'linkStyle',
  'accTitle',
  'accDescr'
]

const PAIRS = ['[]', '()', '{}'].map(([open, close]) => ({ open, close }))

const CONFIGURATION = {
  comments: { lineComment: '%%' },
  brackets: [
    ['[', ']'],
    ['(', ')'],
    ['{', '}']
  ],
  autoClosingPairs: [...PAIRS, { open: '"', close: '"' }],
  surroundingPairs: [...PAIRS, { open: '"', close: '"' }]
}

const ROOT = [
  [/%%\{/, 'annotation', '@directive'],
  [/%%.*$/, 'comment'],
  [/"/, 'string', '@dstring'],
  [/'/, 'string', '@sstring'],
  // An edge label between pipes: A -->|yes| B
  [/\|[^|]*\|/, 'string'],
  // A link or arrow, its heads optional: --> --- -.-> ==> --x o--o
  [/[<xo]?(?:-{2,}|={2,}|-\.-+|-\.|~{3,})[>xo]?/, 'operator'],
  // A node's shape opens its text, read as a string so labels stand apart from ids.
  [/[[({]/, { token: '@brackets', next: '@nodeText' }],
  [/[\])}]/, '@brackets'],
  [/\d+(\.\d+)?/, 'number'],
  [/:::|[;,:&]/, 'delimiter'],
  [
    /[A-Za-z_][\w-]*/,
    {
      cases: {
        '@keywords': 'keyword',
        '@structure': 'type',
        '@directions': 'constant',
        '@default': 'identifier'
      }
    }
  ]
]

// A pragmatic Monarch tokenizer, not a parser: the active theme maps its
// token types to colours, so it follows the light and dark switch.
const TOKENS = {
  defaultToken: '',
  keywords: MERMAID_KEYWORDS,
  structure: STRUCTURE,
  directions: ['TB', 'TD', 'BT', 'RL', 'LR'],
  tokenizer: {
    root: ROOT,
    // Nested openers keep the depth, so the matching closer returns to root.
    nodeText: [
      [/[[({]/, '@brackets', '@nodeText'],
      [/[\])}]/, '@brackets', '@pop'],
      [/"/, 'string', '@dstring'],
      [/[^[\](){}"]+/, 'string']
    ],
    directive: [
      [/\}%%/, 'annotation', '@pop'],
      [/[^}]+/, 'annotation'],
      [/\}/, 'annotation']
    ],
    dstring: [
      [/[^"]+/, 'string'],
      [/"/, 'string', '@pop']
    ],
    sstring: [
      [/[^']+/, 'string'],
      [/'/, 'string', '@pop']
    ]
  }
}

// Makes mermaid a language Monaco knows, so a diagram snippet highlights.
export function registerMermaidLanguage(monaco: MermaidMonaco): void {
  if (monaco.languages.getLanguages().some((language) => language.id === 'mermaid')) return
  monaco.languages.register({ id: 'mermaid' })
  monaco.languages.setLanguageConfiguration('mermaid', CONFIGURATION)
  monaco.languages.setMonarchTokensProvider('mermaid', TOKENS)
}
