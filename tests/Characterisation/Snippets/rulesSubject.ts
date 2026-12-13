// The one file that knows where the snippet library's pure rules live: tags
// and their tree, names and their templates, what is derived from a
// snippet's text, its history, what an imported file becomes, what a secret
// shows, and what a drag may carry. The suites beside it are frozen through
// the conversion; only these bindings move.
import { detectSnippetLanguage } from '../../../src/App/RendererProcess/Snippets/detectSnippetLanguage'
import { buildTagTree as moduleTree } from '../../../src/Modules/Snippets/Domain/TagTree/buildTagTree'
import { canFill as moduleCanFill } from '../../../src/Modules/Snippets/Domain/Template/canFill'
import { cleanTag as moduleCleanTag } from '../../../src/Modules/Snippets/Domain/Tag/cleanTag'
import { derivedFrom as moduleDerived } from '../../../src/Modules/Snippets/Domain/Language/derivedFrom'
import { DIFF_DRAG_TYPE as MODULE_DIFF_DRAG } from '../../../src/Modules/Snippets/Domain/Drag/diffDragType'
import { docTitleKey as moduleTitleKey } from '../../../src/Modules/Snippets/Domain/Name/docTitleKey'
import { dragIdsFrom as moduleDragIds } from '../../../src/Modules/Snippets/Domain/Drag/dragIdsFrom'
import { effectiveLanguage as moduleLanguage } from '../../../src/Modules/Snippets/Domain/Language/effectiveLanguage'
import { expandTemplates as moduleExpand } from '../../../src/Modules/Snippets/Domain/Template/expandTemplates'
import { fillTemplate as moduleFill } from '../../../src/Modules/Snippets/Domain/Template/fillTemplate'
import { fillVars as moduleFillVars } from '../../../src/Modules/Snippets/Domain/Template/fillVars'
import { hasMatchingTag as moduleHasTag } from '../../../src/Modules/Snippets/Domain/Tag/hasMatchingTag'
import { hasTemplate as moduleHasTemplate } from '../../../src/Modules/Snippets/Domain/Template/hasTemplate'
import { historyWith as moduleHistoryWith } from '../../../src/Modules/Snippets/Domain/History/historyWith'
import { isSameTagSet as moduleSameSet } from '../../../src/Modules/Snippets/Domain/Tag/isSameTagSet'
import { isSampleDrag as moduleIsSample } from '../../../src/Modules/Snippets/Domain/Drag/isSampleDrag'
import { isSecret as moduleIsSecret } from '../../../src/Modules/Snippets/Domain/Secret/isSecret'
import { isTagTooDeep as moduleTooDeep } from '../../../src/Modules/Snippets/Domain/Tag/isTagTooDeep'
import { libraryFrom as moduleLibrary } from '../../../src/Modules/Snippets/Domain/Library/libraryFrom'
import { MAX_IMPORT_BYTES as MODULE_IMPORT_BYTES } from '../../../src/Modules/Snippets/Domain/SnippetFile/maxImportBytes'
import { MAX_SNIPPET_HISTORY as MODULE_HISTORY } from '../../../src/Modules/Snippets/Domain/History/maxSnippetHistory'
import { MAX_TAG_DEPTH as MODULE_DEPTH } from '../../../src/Modules/Snippets/Domain/Tag/maxTagDepth'
import { MAX_TAGS as MODULE_MAX_TAGS } from '../../../src/Modules/Snippets/Domain/Tag/maxTags'
import { nextColor as moduleColor } from '../../../src/Modules/Snippets/Domain/Tag/nextColor'
import { nextRank as moduleRank } from '../../../src/Modules/Snippets/Domain/Tag/nextRank'
import { ownTags as moduleOwnTags } from '../../../src/Modules/Snippets/Domain/Tag/ownTags'
import { parseSnippetImport as moduleImport } from '../../../src/Modules/Snippets/Domain/SnippetFile/parseSnippetImport'
import { parseTemplateVars as moduleVars } from '../../../src/Modules/Snippets/Domain/Template/parseTemplateVars'
import { presetFills as modulePresets } from '../../../src/Modules/Snippets/Domain/Template/presetFills'
import { previewText as modulePreview } from '../../../src/Modules/Snippets/Domain/Secret/previewText'
import { promptVars as modulePromptVars } from '../../../src/Modules/Snippets/Domain/Template/promptVars'
import { SAMPLE_DRAG_TYPE as MODULE_SAMPLE_DRAG } from '../../../src/Modules/Snippets/Domain/Drag/sampleDragType'
import { scopeOptions as moduleScopes } from '../../../src/Modules/Snippets/Domain/Tag/scopeOptions'
import { SECRET_MASK as MODULE_MASK } from '../../../src/Modules/Snippets/Domain/Secret/secretMask'
import { sentenceCaseName as moduleSentence } from '../../../src/Modules/Snippets/Domain/Name/sentenceCaseName'
import { setRowDragPayload as moduleRowDrag } from '../../../src/Modules/Snippets/Domain/Drag/setRowDragPayload'
import { setSampleDragPayload as moduleSampleDrag } from '../../../src/Modules/Snippets/Domain/Drag/setSampleDragPayload'
import { SNIPPET_DRAG_TYPE as MODULE_DRAG } from '../../../src/Modules/Snippets/Domain/Drag/snippetDragType'
import { snippetSource as moduleSource } from '../../../src/Modules/Snippets/Domain/Drag/snippetSource'
import { TAG_PALETTE as MODULE_PALETTE } from '../../../src/Modules/Snippets/Domain/Tag/tagPalette'
import { tagPath as modulePath } from '../../../src/Modules/Snippets/Domain/Tag/tagPath'
import { TEMPLATE_TOKENS as MODULE_TOKENS } from '../../../src/Modules/Snippets/Domain/Template/templateTokens'
import { toggledTags as moduleToggled } from '../../../src/Modules/Snippets/Domain/Tag/toggledTags'
import { untitledName as moduleUntitled } from '../../../src/Modules/Snippets/Domain/Name/untitledName'
import { validHistory as moduleValid } from '../../../src/Modules/Snippets/Domain/History/validHistory'
import { versionRows as moduleRows } from '../../../src/Modules/Snippets/Domain/History/versionRows'

type Fields = Readonly<Record<string, unknown>>
type Loose = (...given: readonly unknown[]) => unknown

// Told as whatever the binding beside it says: the suites hand over what a
// file or a drag could hold, which is wider than the module's own types.
const run = (subject: unknown, ...given: readonly unknown[]): never =>
  (subject as Loose)(...given) as never

// ── tags ─────────────────────────────────────────────────────────────────────

export const TAG_PALETTE: readonly string[] = MODULE_PALETTE
export const MAX_TAGS: number = MODULE_MAX_TAGS
export const MAX_TAG_DEPTH: number = MODULE_DEPTH

export const cleanTag = (name: unknown): string => run(moduleCleanTag, name)
export const isSameTagSet = (one: readonly string[], other: readonly string[]): boolean =>
  run(moduleSameSet, one, other)
// The registry is what the library keeps: a colour and a recency rank a tag.
export const nextColor = (registry: Fields): string => run(moduleColor, registry)
export const nextRank = (registry: Fields): number => run(moduleRank, registry)
export const tagPath = (tag: unknown): string[] => run(modulePath, tag)
export const isTagTooDeep = (tag: string): boolean => run(moduleTooDeep, tag)
// The language asked for, or what detection found when none was.
export const effectiveLanguage = (language: unknown, detected: unknown): unknown =>
  run(moduleLanguage, language, detected)
// An entry's tags without its automatic format tag.
export const ownTags = (entry: Fields): string[] => run(moduleOwnTags, entry)

export interface TagNode {
  readonly path: string
  readonly label: string
  readonly items: Fields[]
  readonly count: number
  readonly children: TagNode[]
}

export interface TagTree {
  readonly favorites: Fields[]
  readonly sections: TagNode[]
  readonly untagged: Fields[]
}

export interface TreeOptions {
  // The # scope: only this branch.
  readonly within?: string
  readonly isNested?: boolean
  readonly tagsOf?: (entry: Fields) => string[]
}

export function buildTagTree(rows: readonly Fields[], options?: TreeOptions): TagTree {
  return options === undefined ? run(moduleTree, rows) : run(moduleTree, rows, options)
}

export const scopeOptions = (tags: readonly string[], typed: string): string[] =>
  run(moduleScopes, tags, typed)
export const hasMatchingTag = (entryTags: unknown, active: unknown): boolean =>
  run(moduleHasTag, entryTags, active)
export const toggledTags = (active: readonly string[] | undefined, name: string): string[] =>
  run(moduleToggled, active, name)

// ── names ────────────────────────────────────────────────────────────────────

export const sentenceCaseName = (name: unknown): string => run(moduleSentence, name)
export const untitledName = (now: Date): string => run(moduleUntitled, now)

export interface Clock {
  readonly now?: Date
  readonly locale?: string
}

export const TEMPLATE_TOKENS: readonly { token: string; labelKey: string }[] = MODULE_TOKENS
export const expandTemplates = (text: unknown, clock?: Clock): string =>
  clock === undefined ? run(moduleExpand, text) : run(moduleExpand, text, clock)
export const hasTemplate = (text: unknown): boolean => run(moduleHasTemplate, text)
export const presetFills = (blanks: readonly string[], clock: Clock): Record<string, string> =>
  run(modulePresets, blanks, clock)

export const parseTemplateVars = (text: unknown): string[] => run(moduleVars, text)
export const canFill = (language: string): boolean => run(moduleCanFill, language)
export const fillVars = (language: string, text: string): string[] =>
  run(moduleFillVars, language, text)
export const fillTemplate = (text: unknown, filled: unknown): string =>
  run(moduleFill, text, filled)

// ── what a snippet's text gives ──────────────────────────────────────────────

export interface Derived {
  readonly detected: string
  readonly vars: string[]
}

export const derivedFrom = (entry: Fields, content: string): Derived =>
  run(moduleDerived, entry, content, detectSnippetLanguage)
export const promptVars = (language: string, content: string): string[] =>
  run(modulePromptVars, language, content)

export interface Library {
  readonly tags: Fields
  readonly entries: Fields[]
}

// The library in today's shape, from what the store file parsed to.
export const libraryFrom = (parsed: unknown, untitled: string): Library =>
  run(moduleLibrary, parsed, untitled)

export const docTitleKey = (shown: { isNew: boolean; isEditing: boolean }): string =>
  run(moduleTitleKey, shown)

// ── history ──────────────────────────────────────────────────────────────────

export const MAX_SNIPPET_HISTORY: number = MODULE_HISTORY

export interface Version {
  readonly savedAt: number
  readonly iv: string
  readonly ['data']: string
}

export const validHistory = (kept: unknown): Version[] => run(moduleValid, kept)

// The history once the entry's current box has been put on the end of it.
export const historyWith = (entry: Fields): Version[] => run(moduleHistoryWith, entry)

export const versionRows = (entry: Fields | null): { index: number; at: number }[] =>
  run(moduleRows, entry)

// ── an imported file ─────────────────────────────────────────────────────────

export const MAX_IMPORT_BYTES: number = MODULE_IMPORT_BYTES

export interface Draft {
  readonly name: string
  readonly content: string
  readonly language: string
  readonly tags: string[]
}

export function parseSnippetImport(
  text: unknown,
  fileName?: string
): { snippets: Draft[] } | { refusal: string } {
  const parsed = fileName === undefined ? moduleImport(text) : moduleImport(text, fileName)
  return parsed.ok ? { snippets: parsed.value } : { refusal: parsed.error }
}

// ── a secret ─────────────────────────────────────────────────────────────────

export const SECRET_MASK: string = MODULE_MASK
export const isSecret = (entry: unknown): boolean => run(moduleIsSecret, entry)
export const previewText = (entry: unknown, text?: string): string =>
  run(modulePreview, entry, text)

// ── a snippet as a side of a comparison, and what a drag carries ─────────────

export const DRAG_TYPE: string = MODULE_DRAG
export const DIFF_DRAG_TYPE: string = MODULE_DIFF_DRAG
export const SAMPLE_DRAG_TYPE: string = MODULE_SAMPLE_DRAG

export interface Side {
  readonly path: null
  readonly name: string
  readonly content: string
  readonly snippetId: string
}

export const snippetSource = (entry: unknown, content: unknown): Side | null =>
  run(moduleSource, entry, content)
export const dragIdsFrom = (transfer: unknown, flavour?: string): string[] =>
  flavour === undefined ? run(moduleDragIds, transfer) : run(moduleDragIds, transfer, flavour)
export const setRowDragPayload = (transfer: unknown, flavour: string, ids: string[]): void =>
  void run(moduleRowDrag, transfer, flavour, ids)
export const setSampleDragPayload = (transfer: unknown): void =>
  void run(moduleSampleDrag, transfer)
export const isSampleDrag = (transfer: unknown): boolean => run(moduleIsSample, transfer)
