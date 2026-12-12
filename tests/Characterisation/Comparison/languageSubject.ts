// The one file that knows where a text is told for what it is: the
// language of a snippet, Mermaid source and what pasting does to it, the
// mode a diagram is drawn in, the adapter a loaded file is read by, and
// the draft an opened file becomes. The suites beside it are frozen through
// the conversion; only these bindings move.
import { resolveAdapter } from '../../../src/renderer/src/adapters/index.js'
import { streamedAdapter as legacyStreamed } from '../../../src/renderer/src/adapters/streamedAdapter.js'
import {
  languageForName as legacyLanguageForName,
  textAdapter as legacyText
} from '../../../src/renderer/src/adapters/textAdapter.js'
import { detectSnippetLanguage as legacyDetect } from '../../../src/renderer/src/utils/detectLanguage.js'
import * as mermaid from '../../../src/renderer/src/utils/mermaid.js'
import { openedFileDraft as legacyDraft } from '../../../src/renderer/src/utils/openedFileDraft.js'
import { THEMES as LEGACY_THEMES } from '../../../src/renderer/src/utils/themes.js'

type Fields = Readonly<Record<string, unknown>>
type Loose = (...given: readonly unknown[]) => unknown

const run = (legacy: unknown, ...given: readonly unknown[]): never =>
  (legacy as Loose)(...given) as never

// ── the language of a text ───────────────────────────────────────────────────

export const detectSnippetLanguage = (content: unknown): string => run(legacyDetect, content)

// The language a file name's extension names, if it names one.
export const languageForName = (name: string): string | undefined =>
  run(legacyLanguageForName, name)

// ── Mermaid source ───────────────────────────────────────────────────────────

export const MERMAID_KEYWORDS: readonly string[] = mermaid.MERMAID_KEYWORDS
export const isMermaid = (text: unknown): boolean => run(mermaid.looksLikeMermaid, text)
export const stripMermaidFence = (text: unknown): string => run(mermaid.stripMermaidFence, text)
export const repairMermaid = (text: unknown): string => run(mermaid.repairMermaid, text)

// ── the mode a diagram is drawn in ───────────────────────────────────────────

export const THEME_IDS: string[] = (LEGACY_THEMES as { id: string }[]).map((theme) => theme.id)

export const DIAGRAM_THEME_IDS: string[] = (mermaid.DIAGRAM_THEME_OPTIONS as { id: string }[]).map(
  (option) => option.id
)
export const mermaidThemeFor = (mode: unknown): string => run(mermaid.mermaidThemeFor, mode)
export const effectiveDiagramMode = (appTheme: string, pref?: unknown): string =>
  run(mermaid.effectiveDiagramMode, appTheme, pref)
export const diagramPaperFor = (appTheme: string, pref?: unknown): string =>
  run(mermaid.diagramPaperFor, appTheme, pref)
export const nextDiagramId = (): string => run(mermaid.nextDiagramId)

// ── the adapter a loaded file is read by ─────────────────────────────────────

export interface Adapter {
  readonly id: string
  isMatch(file: unknown): boolean
  comparableOf(file: unknown): Fields
  isSameContent(first: unknown, second: unknown): boolean
}

interface LegacyAdapter {
  readonly id: string
  readonly matches: Loose
  readonly toComparable: Loose
  readonly sameContent?: Loose
}

const adapters = new Map<unknown, Adapter>()

// One adapter object for each legacy one, so that two files read by the
// same adapter get the same object.
function adapterOf(legacy: LegacyAdapter): Adapter {
  const known = adapters.get(legacy) ?? {
    id: legacy.id,
    isMatch: (file): boolean => run(legacy.matches, file),
    comparableOf: (file): Fields => run(legacy.toComparable, file),
    // A streamed file holds nothing to compare, so it never reads as changed.
    isSameContent: (first, second): boolean =>
      legacy.sameContent ? run(legacy.sameContent, first, second) : true
  }
  adapters.set(legacy, known)
  return known
}

export const textAdapter: Adapter = adapterOf(legacyText)
export const streamedAdapter: Adapter = adapterOf(legacyStreamed)
export const adapterFor = (file: unknown): Adapter => adapterOf(run(resolveAdapter, file))

// ── the draft an opened file becomes ─────────────────────────────────────────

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

export const openedFileDraft = (file: {
  path: string
  name: string
  content: string
}): OpenedDraft => run(legacyDraft, file)
