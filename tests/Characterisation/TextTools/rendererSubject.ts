// The one file that knows where the renderer half of TextTools lives. The
// suites beside it were frozen through the conversion; only these bindings moved.
import { createPinia, setActivePinia } from 'pinia'
import type { ComputedRef, Ref } from 'vue'
import { useToolsStore } from '../../../src/App/RendererProcess/TextTools/useToolsStore'
import * as converted from '../../../src/Modules/TextTools/renderer'

// The suites hand the surface fakes of events and elements on purpose; this is
// where they are cast in and the answers cast out.
function ask(subject: unknown, ...given: readonly unknown[]): unknown {
  return (subject as (...passed: readonly unknown[]) => unknown)(...given)
}

export interface LineChoices {
  readonly splitBy: string
  readonly shouldTrim: boolean
  readonly shouldDropBlank: boolean
  readonly shouldDedupe: boolean
  readonly sort: string
  readonly find: string
  readonly replace: string
  readonly mode: string
  readonly isCaseInsensitive: boolean
  readonly prefix: string
  readonly suffix: string
  readonly separator: string
}

export interface LinesOutcome {
  readonly output?: string
  readonly count?: Readonly<Record<'in' | 'out' | 'dupes' | 'replaced', number>>
  readonly error?: string
}

export const SORTS: readonly string[] = converted.LINE_SORTS

export function transformLines(text: string, choices: LineChoices): LinesOutcome {
  return ask(converted.transformLines, text, choices) as LinesOutcome
}

export function caretOffset(root: Element | null): number | null {
  return ask(converted.caretOffset, root) as number | null
}

export function restoreCaret(root: Element | null, offset: number | null): void {
  ask(converted.restoreCaret, root, offset)
}

export type Tree = readonly unknown[]

export function domToBlocks(root: Element | null): Tree {
  return ask(converted.domToBlocks, root) as Tree
}

export type FormatOutcome = 'formatted' | 'declined'

export function formatDom(root: Element | null, id: string): FormatOutcome {
  return converted.formatDom(root, id)
}

export function isInListItem(root: Element | null): boolean {
  return ask(converted.isInListItem, root) as boolean
}

export interface ContentEditable {
  readonly blocks: ComputedRef<Tree>
  readonly version: ComputedRef<number>
  readonly onInput: () => void
  readonly onToggleTask: () => void
  readonly onPaste: (pasted: unknown) => void
  readonly onKeydown: (pressed: unknown) => void
  readonly applyFormat: (id: string) => void
}

export function useContentEditable(editor: {
  readonly root: Ref<HTMLElement | null>
  readonly content: Ref<string>
  readonly dialect: Ref<string>
}): ContentEditable {
  return ask(converted.useContentEditable, editor) as ContentEditable
}

export interface Selection {
  readonly text: string
  readonly start: number
  readonly end: number
}

export type SelectionEdit = (selection: Selection) => Selection | null

export interface FormatToolbar {
  readonly actions: ComputedRef<readonly { readonly id: string }[]>
  readonly applyAction: (id: string) => void
}

export function useFormatToolbar(editors: {
  readonly isMarkdown: Ref<boolean>
  readonly applySelectionEdit: (edit: SelectionEdit) => void
  readonly isPlain?: Ref<boolean>
  readonly rendered?: Ref<{ readonly applyFormat: (id: string) => void } | null>
}): FormatToolbar {
  return ask(converted.useFormatToolbar, editors) as FormatToolbar
}

export function usePanelScroll(panel: Readonly<Record<'value', unknown>>): {
  readonly onKeydown: (pressed: unknown) => void
} {
  return ask(converted.usePanelScroll, panel) as {
    onKeydown: (pressed: unknown) => void
  }
}

export function useToolDraft(key: string): Ref<string> {
  return ask(converted.useToolDraft, key) as Ref<string>
}

export function clearToolDrafts(): void {
  ask(converted.clearToolDrafts)
}

export function offerToolOutput(read: () => string, language: () => string): void {
  ask(converted.offerToolOutput, read, language)
}

export function toolOutput(): { readonly text: string; readonly language: string } | null {
  return ask(converted.toolOutput) as { text: string; language: string } | null
}

export function clearToolOutput(): void {
  ask(converted.clearToolOutput)
}

export interface ToolsStore {
  readonly pinned: readonly string[]
  readonly isPinned: (id: string) => boolean
  readonly rows: readonly { readonly id: string; readonly isPinned: boolean }[]
  readonly leadingRows: (limit: number) => readonly { readonly id: string }[]
  readonly pinnedCount: number
  readonly total: number
  readonly togglePin: (id: string) => void
}

const STORAGE_KEY = 'diffbro.tools'

// What is kept on disk for the tools store, as the text it was written as.
export function keepToolPins(saved: string | null): void {
  if (saved === null) localStorage.removeItem(STORAGE_KEY)
  else localStorage.setItem(STORAGE_KEY, saved)
}

export function keptToolPins(): unknown {
  const saved = localStorage.getItem(STORAGE_KEY)
  return saved === null ? null : (JSON.parse(saved) as unknown)
}

// A store built afresh over whatever is kept, as a relaunch would build it.
export function openToolsStore(): ToolsStore {
  setActivePinia(createPinia())
  return useToolsStore()
}
