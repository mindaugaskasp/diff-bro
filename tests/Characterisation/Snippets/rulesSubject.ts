// The one file that knows where the snippet library's pure rules live: tags
// and their tree, names and their templates, what is derived from a
// snippet's text, its history, what an imported file becomes, what a secret
// shows, and what a drag may carry. The suites beside it are frozen through
// the conversion; only these bindings move.
import { detectSnippetLanguage } from '../../../src/renderer/src/utils/detectLanguage.js'
import * as secrets from '../../../src/renderer/src/utils/secretSnippet.js'
import * as versions from '../../../src/renderer/src/utils/snippetHistory.js'
import * as imports from '../../../src/renderer/src/utils/snippetImport.js'
import * as names from '../../../src/renderer/src/utils/snippetName.js'
import * as sources from '../../../src/renderer/src/utils/snippetSource.js'
import * as states from '../../../src/renderer/src/utils/snippetState.js'
import * as templates from '../../../src/renderer/src/utils/snippetTemplates.js'
import * as filters from '../../../src/renderer/src/utils/tagFilter.js'
import * as trees from '../../../src/renderer/src/utils/tagTree.js'
import * as fills from '../../../src/renderer/src/utils/templateVars.js'

type Fields = Readonly<Record<string, unknown>>
type Loose = (...given: readonly unknown[]) => unknown

// Told as whatever the binding beside it says: the legacy code is untyped.
const run = (legacy: unknown, ...given: readonly unknown[]): never =>
  (legacy as Loose)(...given) as never

// ── tags ─────────────────────────────────────────────────────────────────────

export const TAG_PALETTE: readonly string[] = states.TAG_PALETTE
export const MAX_TAGS: number = states.MAX_TAGS
export const MAX_TAG_DEPTH: number = trees.MAX_TAG_DEPTH

export const cleanTag = (name: unknown): string => run(states.cleanTag, name)
export const isSameTagSet = (one: readonly string[], other: readonly string[]): boolean =>
  run(states.isSameTagSet, one, other)
// The registry is what the library keeps: a colour and a recency rank a tag.
export const nextColor = (registry: Fields): string => run(states.nextColor, registry)
export const nextRank = (registry: Fields): number => run(states.nextRank, registry)
export const tagPath = (tag: unknown): string[] => run(trees.tagPath, tag)
export const isTagTooDeep = (tag: string): boolean => run(trees.isTagTooDeep, tag)
// The language asked for, or what detection found when none was.
export const effectiveLanguage = (language: unknown, detected: unknown): unknown =>
  run(states.effectiveLanguage, language, detected)
// An entry's tags without its automatic format tag.
export const ownTags = (entry: Fields): string[] => run(states.ownTags, entry)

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

export function buildTagTree(items: readonly Fields[], options?: TreeOptions): TagTree {
  if (options === undefined) return run(trees.buildTagTree, items)
  const { isNested, ...rest } = options
  return run(trees.buildTagTree, items, {
    ...rest,
    ...(isNested === undefined ? {} : { nest: isNested })
  })
}

export const scopeOptions = (tags: readonly string[], typed: string): string[] =>
  run(trees.scopeOptions, tags, typed)
export const hasMatchingTag = (entryTags: unknown, active: unknown): boolean =>
  run(filters.matchesTags, entryTags, active)
export const toggledTags = (active: readonly string[] | undefined, name: string): string[] =>
  run(filters.toggleTag, active, name)

// ── names ────────────────────────────────────────────────────────────────────

export const sentenceCaseName = (name: unknown): string => run(names.sentenceCaseName, name)
export const untitledName = (now: Date): string => run(names.untitledName, now)

export interface Clock {
  readonly now?: Date
  readonly locale?: string
}

export const TEMPLATE_TOKENS: readonly { token: string; labelKey: string }[] =
  templates.TEMPLATE_TOKENS
export const expandTemplates = (text: unknown, clock?: Clock): string =>
  clock === undefined
    ? run(templates.expandTemplates, text)
    : run(templates.expandTemplates, text, clock)
export const hasTemplate = (text: unknown): boolean => run(templates.hasTemplate, text)
export const presetFills = (blanks: readonly string[], clock: Clock): Record<string, string> =>
  run(templates.presetFills, blanks, clock)

export const parseTemplateVars = (text: unknown): string[] => run(fills.parseTemplateVars, text)
export const canFill = (language: string): boolean => run(fills.acceptsFills, language)
export const fillVars = (language: string, text: string): string[] =>
  run(fills.fillVars, language, text)
export const fillTemplate = (text: unknown, filled: unknown): string =>
  run(fills.fillTemplate, text, filled)

// ── what a snippet's text gives ──────────────────────────────────────────────

export interface Derived {
  readonly detected: string
  readonly vars: string[]
}

export const derivedFrom = (entry: Fields, content: string): Derived =>
  run(states.derivedFrom, entry, content)
export const promptVars = (language: string, content: string): string[] =>
  run(states.promptVars, language, content)
export const detectedLanguage = (content: string): string => run(detectSnippetLanguage, content)

export interface Library {
  readonly tags: Fields
  readonly entries: Fields[]
}

// The library in today's shape, from what the store file parsed to.
export const libraryFrom = (parsed: unknown, untitled: string): Library =>
  run(states.readLibrary, parsed, untitled)

export const docTitleKey = (shown: { isNew: boolean; isEditing: boolean }): string =>
  run(states.docTitleKey, { isNew: shown.isNew, editing: shown.isEditing })

// ── history ──────────────────────────────────────────────────────────────────

export const MAX_SNIPPET_HISTORY: number = versions.MAX_SNIPPET_HISTORY

export interface Version {
  readonly savedAt: number
  readonly iv: string
  readonly ['data']: string
}

export const validHistory = (kept: unknown): Version[] => run(versions.validHistory, kept)

// The history once the entry's current box has been put on the end of it.
export function historyWith(entry: Fields): Version[] {
  const kept = entry['history']
  const copy = { ...entry, ...(Array.isArray(kept) ? { history: [...(kept as Version[])] } : {}) }
  run(versions.recordVersion, copy)
  return (copy as { history: Version[] }).history
}

export const versionRows = (entry: Fields | null): { index: number; at: number }[] =>
  run(versions.versionRows, entry)

// ── an imported file ─────────────────────────────────────────────────────────

export const MAX_IMPORT_BYTES: number = imports.MAX_IMPORT_BYTES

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
  const parsed: { snippets?: Draft[]; error?: string } =
    fileName === undefined
      ? run(imports.parseSnippetImport, text)
      : run(imports.parseSnippetImport, text, fileName)
  return parsed.snippets ? { snippets: parsed.snippets } : { refusal: String(parsed.error) }
}

// ── a secret ─────────────────────────────────────────────────────────────────

export const SECRET_MASK: string = secrets.SECRET_MASK
export const isSecret = (entry: unknown): boolean => run(secrets.isSecret, entry)
export const previewText = (entry: unknown, text?: string): string =>
  run(secrets.previewText, entry, text)

// ── a snippet as a side of a comparison, and what a drag carries ─────────────

export const DRAG_TYPE: string = sources.DRAG_TYPE
export const DIFF_DRAG_TYPE: string = sources.DIFF_DRAG_TYPE
export const SAMPLE_DRAG_TYPE: string = sources.SAMPLE_DRAG_TYPE

export interface Side {
  readonly path: null
  readonly name: string
  readonly content: string
  readonly snippetId: string
}

export const snippetSource = (entry: unknown, content: unknown): Side | null =>
  run(sources.snippetSource, entry, content)
export const dragIdsFrom = (transfer: unknown, flavour?: string): string[] =>
  flavour === undefined
    ? run(sources.dragIdsFrom, transfer)
    : run(sources.dragIdsFrom, transfer, flavour)
export const setRowDragPayload = (transfer: unknown, flavour: string, ids: string[]): void =>
  void run(sources.setRowDragPayload, transfer, flavour, ids)
export const setSampleDragPayload = (transfer: unknown): void =>
  void run(sources.setSampleDragPayload, transfer)
export const isSampleDrag = (transfer: unknown): boolean => run(sources.isSampleDrag, transfer)
