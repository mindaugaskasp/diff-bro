// The one file that knows where the library's composables live: the sidebar's
// filters and its tag scopes, the tag field, a row's drag, colour menu and
// buttons, the fill-in on a copy, the comparison that follows a snippet, and
// the diagram warm-up. The suites beside it are frozen through the
// conversion; only these bindings move.
//
// The library is the one the store suites open; the rest of the window is a
// script that records what it was asked.
import { vi } from 'vitest'
import { type Ref, nextTick, ref } from 'vue'
import { useVaultStore } from '../../../src/App/Renderer/useVaultStore'
import { useDiagramWarmup } from '../../../src/renderer/src/composables/useDiagramWarmup.js'
import { useRowColorMenu } from '../../../src/renderer/src/composables/useRowColorMenu.js'
import { useSidebarTags } from '../../../src/renderer/src/composables/useSidebarTags.js'
import { useSnippetDiffSync } from '../../../src/renderer/src/composables/useSnippetDiffSync.js'
import {
  isSnippetDragType as legacyIsDragType,
  useSnippetDrag
} from '../../../src/renderer/src/composables/useSnippetDrag.js'
import { useSnippetFill } from '../../../src/renderer/src/composables/useSnippetFill.js'
import {
  DEFAULT_TAG as LEGACY_DEFAULT_TAG,
  useSnippetFilters
} from '../../../src/renderer/src/composables/useSnippetFilters.js'
import { useSnippetRowActions } from '../../../src/renderer/src/composables/useSnippetRowActions.js'
import { useTagInput } from '../../../src/renderer/src/composables/useTagInput.js'
import { useTagScopeSearch } from '../../../src/renderer/src/composables/useTagScopeSearch.js'
import { useDiffStore } from '../../../src/renderer/src/stores/diffStore.js'
import { useUiStore } from '../../../src/renderer/src/stores/uiStore.js'
import { t } from '../../../src/Shared/Ui/t'
import { type Library, openLibrary } from './storeSubject'

type Fields = Readonly<Record<string, unknown>>
type Loose = (...given: readonly unknown[]) => unknown

export const DEFAULT_TAG: string = LEGACY_DEFAULT_TAG
export const textOf = (key: string, named?: Fields): string => t(key, named)

// ── the rest of the window, as a script ──────────────────────────────────────

export interface Desk {
  // Whether the clipboard takes what it is handed.
  isCopyDone: boolean
  // Why a link was not opened, or null when it was.
  linkRefusal: string | null
  shouldPrefillDates: boolean
  readonly copied: string[]
  readonly notices: string[]
  readonly sidebarNotices: string[]
  readonly diagrams: { name: string; code: string }[]
  readonly links: string[]
  readonly claudeLinks: string[]
  // The sides of the comparison on screen, by the snippet each came from.
  readonly sides: { left: string | null; right: string | null }
  readonly received: { side: string; source: Fields }[]
  sidebarTags: string[]
  // The tags each saved diff carries.
  diffTags: string[][]
  // What the last fill-in was for.
  lastFill: unknown
  warmUps: number
}

const newDesk = (): Desk => ({
  isCopyDone: true,
  linkRefusal: null,
  shouldPrefillDates: false,
  copied: [],
  notices: [],
  sidebarNotices: [],
  diagrams: [],
  links: [],
  claudeLinks: [],
  sides: { left: null, right: null },
  received: [],
  sidebarTags: [],
  diffTags: [],
  lastFill: null,
  warmUps: 0
})

const world: { desk: Desk } = { desk: newDesk() }

vi.mock('../../../src/renderer/src/composables/useMermaid.js', () => ({
  warmMermaid: (): void => {
    world.desk.warmUps += 1
  }
}))

function installBridge(): void {
  const { desk } = world
  const bridge = {
    copyText: (text: string): Promise<Fields> => {
      if (desk.isCopyDone) desk.copied.push(text)
      return Promise.resolve({ ok: desk.isCopyDone })
    },
    openLink: (url: string): Promise<Fields> => {
      desk.links.push(url)
      return Promise.resolve(desk.linkRefusal === null ? { ok: true } : { error: desk.linkRefusal })
    },
    openClaudeLink: (url: string): Promise<Fields> => {
      desk.claudeLinks.push(url)
      return Promise.resolve({ ok: true })
    }
  }
  Object.assign(window, { api: bridge })
}

// The legacy stores, reading from and recording into the script.
function installDesk(): void {
  const { desk } = world
  const diff = useDiffStore() as unknown as Record<string, unknown>
  const rows = useUiStore() as unknown as Record<string, unknown>
  diff['showNotice'] = (text: string): void => void desk.notices.push(text)
  diff['receive'] = (side: string, source: Fields): void =>
    void desk.received.push({ side, source })
  rows['showSidebarNotice'] = (text: string): void => void desk.sidebarNotices.push(text)
  rows['openMermaid'] = (name: string, code: string): void =>
    void desk.diagrams.push({ name, code })
}

// What the script says now, put where the legacy stores keep it.
function syncDesk(): void {
  const { desk } = world
  const diff = useDiffStore() as unknown as Record<string, unknown>
  const rows = useUiStore() as unknown as Record<string, unknown>
  const vault = useVaultStore()
  diff['left'] = desk.sides.left === null ? null : { snippetId: desk.sides.left }
  diff['right'] = desk.sides.right === null ? null : { snippetId: desk.sides.right }
  rows['prefillFillDates'] = desk.shouldPrefillDates
  rows['sidebarTags'] = desk.sidebarTags
  Object.assign(vault, {
    entries: desk.diffTags.map((tags, index) => ({ id: `d${index.toString()}`, tags }))
  })
}

function noteDesk(): void {
  const rows = useUiStore() as unknown as Record<string, unknown>
  world.desk.sidebarTags = [...(rows['sidebarTags'] as string[])]
  world.desk.lastFill = rows['lastSnippetFill']
}

// ── the composables ──────────────────────────────────────────────────────────

interface Named {
  readonly id?: string
  readonly name: string
}

export interface Filters {
  query(text?: string): string
  activeTags(): string[]
  isFiltering(): boolean
  toggleTag(name: string): void
  clear(): void
  favorites(): string[]
  others(): string[]
  hasVisible(): boolean
  chips(): { name: string; label: string; color: string | null; count: number }[]
}

export interface TagField {
  tags(): string[]
  input(text?: string): string
  // The deepest path a refused tag could go, or '' when none was refused.
  tooDeep(): string
  canAddMore(): boolean
  suggestions(): string[]
  tagsWithTyped(): string[]
  colorFor(tag: string): string
  add(raw: string): void
  remove(tag: string): void
  // Whether the key was taken from the field.
  isKeyTaken(key: string): boolean
  blur(): void
  newColors(): Record<string, string>
  untilSettled(): Promise<void>
}

export interface ScopeSearch {
  query(text?: string): string
  scope(path?: string): string
  options(): string[]
  cursor(): number
  pick(path: string): void
  startHash(): void
  openList(): void
  closeList(): void
  isKeyTaken(key: string): boolean
  untilSettled(): Promise<void>
}

export interface ColorMenu {
  cursor(): number
  readonly clearIndex: number
  readonly secretIndex: number
  readonly colors: string[]
  // Whether the key was kept from whatever is behind the menu.
  isKeyTaken(key: string): boolean
  choose(color: string | null): void
  point(index: number): void
  readonly picked: (string | null)[]
  readonly asked: string[]
}

export interface SidebarTags {
  activeTags(): string[]
  all(): { name: string; color: string; count: number }[]
  namesIn(panel: string): string[]
  pick(name: string): void
  clear(): void
}

export interface Fill {
  readonly name: string
  readonly vars: string[]
  values(filled?: Record<string, string>): Record<string, string>
  copyFilled(): Promise<void>
  close(): void
}

export interface RowActions {
  copySnippet(): Promise<void>
  viewDiagram(): Promise<void>
  openUrl(): Promise<void>
  openLink(): Promise<void>
}

export interface Scene {
  readonly library: Library
  readonly desk: Desk
  filters(): Filters
  tagField(initial?: string[], visibleTags?: number): TagField
  sidebarTags(): SidebarTags
  // The fill-in over what the store holds pending.
  fill(): Fill
  rowActions(id: string | null): RowActions
  // The comparison starts following the snippets its sides came from.
  followSnippets(): void
  watchForDiagrams(): void
  untilSettled(): Promise<void>
}

// What a ref holds, as whatever the binding beside it says.
const heldIn = (kept: unknown): never => (kept as { ['value']: never }).value

const namesOf = (entries: unknown): string[] =>
  (heldIn(entries) as Named[]).map((entry) => entry.name)

interface Pressed {
  readonly key: string
  preventDefault(): void
  stopPropagation(): void
}

// A key press, and whether whatever took it kept it from going further.
function keyPress(key: string): { event: Pressed; isTaken: () => boolean } {
  const taken = { isPrevented: false }
  const event = {
    key,
    preventDefault: (): void => void Object.assign(taken, { isPrevented: true }),
    stopPropagation: (): void => undefined
  }
  return { event, isTaken: () => taken.isPrevented }
}

function filtersOver(): Filters {
  const kept = (useSnippetFilters as Loose)() as Record<string, unknown>
  const query = kept['query'] as Ref<string>
  return {
    query: (text): string => {
      if (text !== undefined) query.value = text
      return query.value
    },
    activeTags: () => [...(heldIn(kept['activeTags']) as Set<string>)],
    isFiltering: () => heldIn(kept['filtering']),
    toggleTag: (name): void => void (kept['toggleTag'] as Loose)(name),
    clear: (): void => void (kept['clearFilters'] as Loose)(),
    favorites: () => namesOf(kept['visibleFavorites']),
    others: () => namesOf(kept['visibleListed']),
    hasVisible: () => Boolean(heldIn(kept['anyVisible'])),
    chips: () => [...(heldIn(kept['tagChips']) as ReturnType<Filters['chips']>)]
  }
}

function tagFieldOver(initial?: string[], visibleTags?: number): TagField {
  const options = visibleTags === undefined ? [] : [{ visibleTags }]
  const kept = (useTagInput as Loose)(initial, ...options) as Record<string, unknown>
  const input = kept['input'] as Ref<string>
  return {
    tags: () => [...(heldIn(kept['tags']) as string[])],
    input: (text): string => {
      if (text !== undefined) input.value = text
      return input.value
    },
    tooDeep: () => heldIn(kept['tooDeep']),
    canAddMore: () => heldIn(kept['canAddMore']),
    suggestions: () => [...(heldIn(kept['suggestions']) as string[])],
    tagsWithTyped: () => [...(heldIn(kept['tagsWithTyped']) as string[])],
    colorFor: (tag) => (kept['colorFor'] as Loose)(tag) as string,
    add: (raw): void => void (kept['add'] as Loose)(raw),
    remove: (tag): void => void (kept['remove'] as Loose)(tag),
    isKeyTaken: (key): boolean => {
      const press = keyPress(key)
      ;(kept['onKey'] as Loose)(press.event)
      return press.isTaken()
    },
    blur: (): void => void (kept['onBlur'] as Loose)(),
    newColors: () => (kept['newColors'] as Loose)() as Record<string, string>,
    untilSettled: () => nextTick()
  }
}

// Sets a ref when given something, and answers what it holds.
function setOrRead(held: Ref<string>, text?: string): string {
  if (text !== undefined) Object.assign(held, { value: text })
  return held.value
}

// The search box's tag scopes, over the tags a list carries.
export function openScopeSearch(tags: readonly string[]): ScopeSearch {
  const query = ref('')
  const scope = ref('')
  const kept = (useTagScopeSearch as Loose)({ query, scope, tags: () => [...tags] }) as Record<
    string,
    unknown
  >
  return {
    query: (text) => setOrRead(query, text),
    scope: (path) => setOrRead(scope, path),
    options: () => [...(heldIn(kept['options']) as string[])],
    cursor: () => heldIn(kept['cursor']),
    pick: (path): void => void (kept['pick'] as Loose)(path),
    startHash: (): void => void (kept['startHash'] as Loose)(),
    openList: (): void => void (kept['openList'] as Loose)(),
    closeList: (): void => void (kept['closeList'] as Loose)(),
    isKeyTaken: (key): boolean => {
      const press = keyPress(key)
      ;(kept['onKeydown'] as Loose)(press.event)
      return press.isTaken()
    },
    untilSettled: () => nextTick()
  }
}

// ── a row's drag ─────────────────────────────────────────────────────────────

export interface Drag {
  // Starts a drag of a row; answers what was put on it, or null when the
  // drag was refused.
  dragOf(entry: Fields): { flavour: string; text: string; effectAllowed: string } | null
  idsIn(transfer: unknown): string[]
  isSnippetDragType(transfer: unknown): boolean
  isSnippetDrag(transfer: unknown): boolean
}

export function openDrag(): Drag {
  const kept = (useSnippetDrag as Loose)() as Record<string, Loose>
  return {
    dragOf: (entry): ReturnType<Drag['dragOf']> => {
      const put: { flavour: string; text: string }[] = []
      const transfer = {
        effectAllowed: '',
        ['setData']: (flavour: string, text: string): void => void put.push({ flavour, text })
      }
      const press = keyPress('')
      kept['startDrag']?.(
        {
          dataTransfer: transfer,
          preventDefault: (): void => {
            press.event.preventDefault()
          }
        },
        entry
      )
      const [first] = put
      return press.isTaken() || !first ? null : { ...first, effectAllowed: transfer.effectAllowed }
    },
    idsIn: (transfer) => kept['snippetIdsIn']?.(transfer) as string[],
    isSnippetDragType: (transfer) =>
      (legacyIsDragType as Loose)(transfer) === true &&
      kept['isSnippetDragType']?.(transfer) === true,
    isSnippetDrag: (transfer) => kept['isSnippetDrag']?.(transfer) as boolean
  }
}

// ── a row's colour menu ──────────────────────────────────────────────────────

export function openColorMenu(current: string | null): ColorMenu {
  const picked: (string | null)[] = []
  const asked: string[] = []
  const kept = (useRowColorMenu as Loose)({
    current: () => current,
    onPick: (color: string | null): void => void picked.push(color),
    onSecret: (): void => void asked.push('secret'),
    onClose: (): void => void asked.push('close')
  }) as Record<string, unknown>
  return {
    picked,
    asked,
    clearIndex: kept['clearIndex'] as number,
    secretIndex: kept['secretIndex'] as number,
    colors: (kept['colors'] as { id: string }[]).map((color) => color.id),
    cursor: () => heldIn(kept['cursor']),
    isKeyTaken: (key): boolean => {
      const press = keyPress(key)
      ;(kept['onKeydown'] as Loose)(press.event)
      return press.isTaken()
    },
    choose: (color): void => void (kept['choose'] as Loose)(color),
    point: (index): void => void (kept['point'] as Loose)(index)
  }
}

// ── the window ───────────────────────────────────────────────────────────────

function sidebarTagsOver(): SidebarTags {
  syncDesk()
  const kept = (useSidebarTags as Loose)() as Record<string, unknown>
  return {
    activeTags: () => [...(heldIn(kept['active']) as string[])],
    all: () => [...(heldIn(kept['all']) as ReturnType<SidebarTags['all']>)],
    namesIn: (panel) => (kept['namesIn'] as Loose)(panel) as string[],
    pick: (name): void => {
      ;(kept['pick'] as Loose)(name)
      noteDesk()
    },
    clear: (): void => {
      ;(kept['clear'] as Loose)()
      noteDesk()
    }
  }
}

function fillOver(): Fill {
  syncDesk()
  const kept = (useSnippetFill as Loose)() as Record<string, unknown>
  const filledIn = kept['values'] as Ref<Record<string, string>>
  return {
    name: kept['name'] as string,
    vars: kept['vars'] as string[],
    values: (filled): Record<string, string> => {
      if (filled) filledIn.value = filled
      return { ...filledIn.value }
    },
    copyFilled: async (): Promise<void> => {
      await (kept['copyFilled'] as Loose)()
      noteDesk()
    },
    close: (): void => void (kept['close'] as Loose)()
  }
}

function rowActionsOver(library: Library, id: string | null): RowActions {
  const kept = (useSnippetRowActions as Loose)(() => library.entry(id)) as Record<string, Loose>
  const run = (name: string) => async (): Promise<void> => {
    await kept[name]?.()
  }
  return {
    copySnippet: run('copySnippet'),
    viewDiagram: run('viewDiagram'),
    openUrl: run('openUrl'),
    openLink: run('openLink')
  }
}

// A fresh window: an empty library, the script as it is when all is well.
export function openScene(): Scene {
  world.desk = newDesk()
  const library = openLibrary()
  installBridge()
  installDesk()
  return {
    library,
    desk: world.desk,
    filters: filtersOver,
    tagField: tagFieldOver,
    sidebarTags: sidebarTagsOver,
    fill: fillOver,
    rowActions: (id) => rowActionsOver(library, id),
    followSnippets: (): void => {
      syncDesk()
      useSnippetDiffSync()
    },
    watchForDiagrams: (): void => {
      useDiagramWarmup()
    },
    untilSettled: async (): Promise<void> => {
      await nextTick()
      await new Promise((resolve) => {
        setTimeout(resolve, 0)
      })
    }
  }
}
