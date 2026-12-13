// The one file that knows where a text is told for what it is: the
// language of a snippet, Mermaid source and what pasting does to it, the
// mode a diagram is drawn in, the adapter a loaded file is read by, and
// the draft an opened file becomes. The suites beside it are frozen through
// the conversion; only these bindings move.
import { adapterFor as appAdapterFor } from '../../../src/App/RendererProcess/Comparison/adapterFor'
import { detectSnippetLanguage as appDetect } from '../../../src/App/RendererProcess/Snippets/detectSnippetLanguage'
import { openedFileDraft as appDraft } from '../../../src/App/RendererProcess/Snippets/openedFileDraft'
import type { ComparisonAdapter } from '../../../src/Modules/Comparison/Domain/Adapter/ComparisonAdapter'
import { diagramPaperFor as modulePaperFor } from '../../../src/Modules/Comparison/Domain/Diagram/diagramPaperFor'
import { DIAGRAM_THEME_OPTIONS } from '../../../src/Modules/Comparison/Domain/Diagram/diagramThemeOptions'
import { effectiveDiagramMode as moduleMode } from '../../../src/Modules/Comparison/Domain/Diagram/effectiveDiagramMode'
import { isMermaid as moduleIsMermaid } from '../../../src/Modules/Comparison/Domain/Diagram/isMermaid'
import { languageForName as moduleLanguageForName } from '../../../src/Modules/Comparison/Domain/Language/languageForName'
import { MERMAID_KEYWORDS as MODULE_KEYWORDS } from '../../../src/Modules/Comparison/Domain/Diagram/mermaidKeywords'
import { mermaidThemeFor as moduleThemeFor } from '../../../src/Modules/Comparison/Domain/Diagram/mermaidThemeFor'
import type { OpenedDraft } from '../../../src/Modules/Comparison/Domain/Opening/openedFileDraft'
import { repairMermaid as moduleRepair } from '../../../src/Modules/Comparison/Domain/Diagram/repairMermaid'
import { stripMermaidFence as moduleStrip } from '../../../src/Modules/Comparison/Domain/Diagram/stripMermaidFence'
import { nextDiagramId as moduleNextId } from '../../../src/Modules/Comparison/Renderer/Diagram/nextDiagramId'
import { isDarkTheme, THEMES as LEGACY_THEMES } from '../../../src/Modules/Settings/renderer'

export type { OpenedDraft }

// ── the language of a text ───────────────────────────────────────────────────

export const detectSnippetLanguage = (content: unknown): string => appDetect(content)

// The language a file name's extension names, if it names one.
export const languageForName = (name: string): string | undefined => moduleLanguageForName(name)

// ── Mermaid source ───────────────────────────────────────────────────────────

export const MERMAID_KEYWORDS: readonly string[] = MODULE_KEYWORDS
export const isMermaid = (text: unknown): boolean => moduleIsMermaid(text)
export const stripMermaidFence = (text: unknown): string => moduleStrip(text)
export const repairMermaid = (text: unknown): string => moduleRepair(text)

// ── the mode a diagram is drawn in ───────────────────────────────────────────

export const THEME_IDS: string[] = LEGACY_THEMES.map((theme) => theme.id)

// Whether an app theme's ground is dark, which the settings still own.
const isDarkApp = (appTheme: string): boolean => isDarkTheme(appTheme)

export const DIAGRAM_THEME_IDS: string[] = DIAGRAM_THEME_OPTIONS.map((option) => option.id)
export const mermaidThemeFor = (mode: unknown): string => moduleThemeFor(mode)
export const effectiveDiagramMode = (appTheme: string, pref?: unknown): string =>
  moduleMode(isDarkApp(appTheme), pref)
export const diagramPaperFor = (appTheme: string, pref?: unknown): string =>
  modulePaperFor(isDarkApp(appTheme), pref)
export const nextDiagramId = (): string => moduleNextId()

// ── the adapter a loaded file is read by ─────────────────────────────────────

type Fields = Readonly<Record<string, unknown>>

export interface Adapter {
  readonly id: string
  isMatch(file: unknown): boolean
  comparableOf(file: unknown): Fields
  isSameContent(first: unknown, second: unknown): boolean
}

// The registry's own adapters, loosely typed for cases that hand in what
// no adapter should be given.
const looseAdapter = (adapter: ComparisonAdapter<never>): Adapter => adapter

export const adapterFor = (file: unknown): Adapter => looseAdapter(appAdapterFor(file as never))
export const textAdapter: Adapter = adapterFor({ name: 'plain' })
export const streamedAdapter: Adapter = adapterFor({ kind: 'streamed' })

// ── the draft an opened file becomes ─────────────────────────────────────────

export const openedFileDraft = (file: {
  path: string
  name: string
  content: string
}): OpenedDraft => appDraft(file)
