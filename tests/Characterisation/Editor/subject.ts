// The one file that knows where the editor's composables live: the code
// text's size and face, the Monaco input and the diff pane, the editor's
// theme, the opening of a saved diff, and the snippet document's tab, draft
// and ways into editing. The suites beside it are frozen through the
// conversion; only these bindings move.
import { vi } from 'vitest'
import type { ComputedRef, Ref } from 'vue'
import type { DiffTab } from '../../../src/Modules/Tabs/Domain/Tab/DiffTab'
import { monacoModule } from './fakeMonaco'
import * as editorText from '../../../src/App/RendererProcess/Editor/useEditorText'
import * as monacoInput from '../../../src/App/RendererProcess/Editor/useMonacoInput'
import * as diffPane from '../../../src/App/RendererProcess/Editor/useMonacoDiffPane'
import { applyMonacoTheme as typedApplyTheme } from '../../../src/App/RendererProcess/Editor/applyMonacoTheme'
import { MONACO_THEME as TYPED_THEME } from '../../../src/App/RendererProcess/Editor/monacoTheme'
import { hasOpenedSavedDiff as typedOpened } from '../../../src/App/RendererProcess/Vault/hasOpenedSavedDiff'
import * as tabContent from '../../../src/App/RendererProcess/Tabs/useTabContent'
import * as snippetTabs from '../../../src/App/RendererProcess/Tabs/useSnippetTabs'
import * as inlineEdit from '../../../src/App/RendererProcess/Snippets/useSnippetInlineEdit'
import * as snippetDraft from '../../../src/App/RendererProcess/Snippets/Draft/useSnippetDraft'

vi.mock('monaco-editor', async (importOriginal) => monacoModule(await importOriginal()))

// ── the code text's size and face ────────────────────────────────────────────

export interface EditorOptions {
  readonly fontSize?: number
  readonly fontFamily?: string
}

interface TextTarget {
  readonly updateOptions: (options: EditorOptions) => void
}

export interface FontSource {
  readonly ['getOption']: (id: unknown) => { fontSize: number }
}

export interface EditorText {
  attach: (editor: TextTarget, fontSource?: FontSource) => void
  detach: () => void
}

// The editor's text measures its resting size where no source is named.
const textOf = (typed: ReturnType<typeof editorText.useEditorText>): EditorText => ({
  attach: (editor, fontSource): void => {
    typed.attach(editor, (fontSource ?? editor) as never)
  },
  detach: typed.detach
})

export const useEditorText = (opts?: { ['basePx']?: number }): EditorText =>
  textOf(editorText.useEditorText(opts?.basePx === undefined ? {} : { restingPx: opts.basePx }))

// ── the Monaco input ─────────────────────────────────────────────────────────

export interface MonacoInputArgs {
  container: Ref<HTMLElement | null>
  content: Ref<string>
  language: Ref<string>
  readOnly?: Ref<boolean>
  options?: Readonly<Record<string, unknown>>
}

export interface Selection {
  text: string
  start: number
  end: number
}

export interface MonacoInput {
  ready: Ref<boolean>
  cursor: Ref<{ line: number; column: number } | null>
  reset: (text?: string) => void
  applySelectionEdit: (transform: (selection: Selection) => Selection | null) => void
  layout: () => void
  openFind: (withReplace: boolean) => void
  editorInstance: () => object | null
}

export const useMonacoInput = (args: MonacoInputArgs): MonacoInput =>
  monacoInput.useMonacoInput(args)

// ── the diff pane and the editor's theme ─────────────────────────────────────

export interface DiffPaneArgs {
  container: Ref<HTMLElement | null>
  original: Ref<string>
  modified: Ref<string>
  language?: Ref<string>
}

export type LineStats = { additions: number; deletions: number } | null

export const useMonacoDiffPane = (args: DiffPaneArgs): { stats: Ref<LineStats> } =>
  diffPane.useMonacoDiffPane(args)

export const MONACO_THEME: string = TYPED_THEME

export const applyMonacoTheme = (theme: string): void => {
  typedApplyTheme(theme)
}

// ── a saved diff, and the snippet document's tab ─────────────────────────────

// Renamed for the rule that a boolean answer asks a question.
export const hasOpenedSavedDiff = async (entryId: string): Promise<boolean> => typedOpened(entryId)

export interface TabFields {
  name: Ref<string>
  content: Ref<string>
  language: Ref<string>
  ['secret']: Ref<boolean>
}

export const useTabContent = (
  tab: DiffTab,
  fields: TabFields,
  editing: { id: string | null }
): { saveAsFile: () => Promise<unknown> } => tabContent.useTabContent(tab, fields, editing)

export interface SnippetTabs {
  activeSnippetTab: ComputedRef<DiffTab | null>
  snippetTabs: ComputedRef<DiffTab[]>
}

export const useSnippetTabs = (): SnippetTabs => snippetTabs.useSnippetTabs()

// ── the snippet's draft ──────────────────────────────────────────────────────

export interface Editing {
  id: string | null
  initialName?: string
  initialContent?: string
  initialTags?: string[]
  initialLanguage?: string
}

export interface SnippetHost {
  editing: Editing
  onClose: () => void
  onSaved: (id: string) => void
}

interface TagValues {
  tags: string[]
  tagColors: Record<string, string>
}

export interface SnippetDraft {
  isNew: Ref<boolean>
  name: Ref<string>
  content: Ref<string>
  ['secret']: ComputedRef<boolean>
  ['revealed']: Ref<boolean>
  ['masked']: ComputedRef<boolean>
  toggleReveal: () => void
  ['saving']: Ref<boolean>
  initialTags: string[]
  tags: Ref<string[]>
  setTags: (tags: string[]) => void
  chosenLanguage: Ref<string>
  language: ComputedRef<string>
  isMermaid: ComputedRef<boolean>
  isJira: ComputedRef<boolean>
  isMarkdown: ComputedRef<boolean>
  ['editMode']: Ref<boolean>
  startEditing: () => void
  canRepair: ComputedRef<boolean>
  save: (tagValues: TagValues | null, opts?: { ['auto']?: boolean }) => Promise<void>
  close: () => void
  isDirty: ComputedRef<boolean>
  ['confirmingDiscard']: Ref<boolean>
  requestClose: () => void
  keepEditing: () => void
  discardDraft: () => void
  repairDiagram: () => void
  replaceContent: (text: string) => void
  copyContent: () => Promise<boolean>
  captureImage: () => void
  expandDiagram: (theme?: string) => void
}

// The copy answers whether it copied, under its question's name.
const draftOf = (typed: ReturnType<typeof snippetDraft.useSnippetDraft>): SnippetDraft => ({
  ...typed,
  copyContent: typed.hasCopiedContent
})

export const useSnippetDraft = (host: SnippetHost): SnippetDraft =>
  draftOf(snippetDraft.useSnippetDraft(host as never))

// ── the snippet document's ways into editing ─────────────────────────────────

export interface DocumentHead {
  focusName: () => void
  focusTags: () => void
}

interface InlineKeyPress {
  key: string
  target?: unknown
  currentTarget?: unknown
}

export interface InlineEditArgs {
  draft: SnippetDraft
  tab: { id: string }
  head: Ref<DocumentHead | null>
  save: () => void
  onDropFile: (pressed: object) => void
}

export interface SnippetInlineEdit {
  canSave: ComputedRef<boolean>
  onKeydown: (pressed: InlineKeyPress) => void
  onContentPointerDown: () => void
  editName: () => Promise<void>
  editTags: () => Promise<void>
  repair: () => void
  setLanguage: (language: string) => void
  dropFile: (pressed: object) => void
}

export const useSnippetInlineEdit = (args: InlineEditArgs): SnippetInlineEdit =>
  inlineEdit.useSnippetInlineEdit(args as never) as unknown as SnippetInlineEdit
