import { isMarkdownProse } from './isMarkdownProse'
import { isMermaid } from '../Diagram/isMermaid'
import { isPhpAssignment } from './isPhpAssignment'
import { LANGUAGE_SIGNS } from './languageSigns'
import { shebangLanguage } from './shebangLanguage'

// A snippet may be eight megabytes and may come from someone else, so
// only its start is looked at.
const DETECT_LIMIT = 50_000

// What tells a link and JSON, which other modules own.
export interface LanguageProbes {
  readonly isClaudeLink: (text: string) => boolean
  readonly isValidJson: (text: string) => boolean
}

const MARKDOWN_FENCE = /^```/mu

function textOf(content: unknown): string {
  if (typeof content === 'string') return content
  return typeof content === 'number' ? content.toString() : ''
}

const isJson = (text: string, probes: LanguageProbes): boolean =>
  (text.startsWith('{') || text.startsWith('[')) && probes.isValidJson(text)

// What is told before any code: a link, JSON, a diagram, and a fence,
// which comes after the diagram so that a fenced one is not claimed by its
// fence, and before code so that code inside a fence cannot win.
function leadingLanguage(text: string, probes: LanguageProbes): string | null {
  if (probes.isClaudeLink(text)) return 'claude'
  if (isJson(text, probes)) return 'json'
  if (isMermaid(text)) return 'mermaid'
  return MARKDOWN_FENCE.test(text) ? 'markdown' : null
}

// Prose comes after code, so that a lone heading mark cannot pre-empt a
// program, and before the weak sign of PHP: an assignment in an indented
// block is a note about PHP.
function proseLanguage(text: string): string {
  if (isMarkdownProse(text)) return 'markdown'
  return isPhpAssignment(text) ? 'php' : 'plaintext'
}

const signedLanguage = (text: string): string | undefined =>
  shebangLanguage(text) ?? LANGUAGE_SIGNS.find(([, isSign]) => isSign(text))?.[0]

// A cheap best guess at a snippet's language, for colouring. Each sign
// fires only on something distinctive: a wrong one colours a whole snippet
// wrongly, a missed one only leaves it plain.
export function detectSnippetLanguage(content: unknown, probes: LanguageProbes): string {
  const text = textOf(content).slice(0, DETECT_LIMIT).trim()
  if (text === '') return 'plaintext'
  return leadingLanguage(text, probes) ?? signedLanguage(text) ?? proseLanguage(text)
}
