// The one file that knows where the library's composables live: the sidebar's
// filters and its tag scopes, the tag field, a row's drag, colour menu and
// buttons, the fill-in on a copy, the comparison that follows a snippet, and
// the diagram warm-up. The suites beside it are frozen through the
// conversion; only these bindings move.
//
// The library is the one the store suites open; the rest of the window is a
// script that records what it was asked.
import { type Ref, nextTick, ref } from 'vue'
import { firstClaudeUrl } from '../../../src/Modules/Claude/Domain/Link/firstClaudeUrl'
import { DEFAULT_TAG as MODULE_DEFAULT_TAG } from '../../../src/Modules/Snippets/Renderer/Filter/defaultTag'
import { isSnippetDragType as moduleIsDragType } from '../../../src/Modules/Snippets/Renderer/Drag/isSnippetDragType'
import { useDiagramWarmup } from '../../../src/Modules/Snippets/Renderer/Editor/useDiagramWarmup'
import { pickedRowColor } from '../../../src/Modules/Snippets/Domain/RowColor/pickedRowColor'
import { snippetMenuEntries } from '../../../src/Modules/Snippets/Renderer/Row/snippetMenuEntries'
import { useRowMenu } from '../../../src/Shared/Ui/Menu/useRowMenu'
import { useSidebarTags } from '../../../src/Modules/Snippets/Renderer/Filter/useSidebarTags'
import { useSnippetDiffSync } from '../../../src/Modules/Snippets/Renderer/Drag/useSnippetDiffSync'
import { useSnippetDrag } from '../../../src/Modules/Snippets/Renderer/Drag/useSnippetDrag'
import { useSnippetFill } from '../../../src/Modules/Snippets/Renderer/Template/useSnippetFill'
import { useSnippetFilters } from '../../../src/Modules/Snippets/Renderer/Filter/useSnippetFilters'
import { useSnippetRowActions } from '../../../src/Modules/Snippets/Renderer/Row/useSnippetRowActions'
import { useTagInput } from '../../../src/Modules/Snippets/Renderer/Tag/useTagInput'
import { useTagScopeSearch } from '../../../src/Modules/Snippets/Renderer/Filter/useTagScopeSearch'
import { t } from '../../../src/Shared/Ui/Locale/t'
import { type Library, openLibrary, openStore } from './storeSubject'

type Fields = Readonly<Record<string, unknown>>

export const DEFAULT_TAG: string = MODULE_DEFAULT_TAG
export const textOf = (key: string, named?: Fields): string => t(key, named)

// ── the rest of the window, as a script ──────────────────────────────────────

interface Desk {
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

// The rest of the window, as the composables reach it.
const sidebarDesk = {
  diffTags: (): string[][] => world.desk.diffTags,
  sidebarTags: (): string[] => world.desk.sidebarTags,
  setSidebarTags: (tags: string[]): void => {
    world.desk.sidebarTags = tags
  }
}

const showNotice = (text: string): void => void world.desk.notices.push(text)

const fillDesk = {
  shouldPrefillDates: (): boolean => world.desk.shouldPrefillDates,
  locale: (): string => 'en',
  copyText: (text: string): Promise<unknown> => {
    world.desk.copied.push(text)
    return Promise.resolve({ ok: true })
  },
  showNotice,
  noteFill: (snippetId: string | null): void => {
    world.desk.lastFill = { snippetId }
  }
}

const rowDesk = {
  isCopied: (text: string): Promise<boolean> => {
    if (world.desk.isCopyDone) world.desk.copied.push(text)
    return Promise.resolve(world.desk.isCopyDone)
  },
  showNotice,
  showSidebarNotice: (text: string): void => void world.desk.sidebarNotices.push(text),
  openMermaid: (name: string, code: string): void => void world.desk.diagrams.push({ name, code }),
  isLinkOpened: (url: string): Promise<boolean> => {
    world.desk.links.push(url)
    return Promise.resolve(world.desk.linkRefusal === null)
  },
  claudeLinkIn: firstClaudeUrl,
  openClaudeLink: (url: string): Promise<unknown> => {
    world.desk.claudeLinks.push(url)
    return Promise.resolve({ ok: true })
  }
}

const comparisonDesk = {
  snippetIdOf: (side: 'left' | 'right'): string | null => world.desk.sides[side],
  receive: (side: string, source: object): void =>
    void world.desk.received.push({ side, source: { ...source } })
}

// ── the composables ──────────────────────────────────────────────────────────

interface Filters {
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

interface TagField {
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
  // Every target in order, a swatch as `color:<name>`.
  readonly targets: string[]
  // Whether the key was kept from whatever is behind the menu.
  isKeyTaken(key: string): boolean
  point(index: number): void
  // The colour each picked swatch leaves on the row.
  readonly picked: (string | null)[]
  readonly asked: string[]
}

interface SidebarTags {
  activeTags(): string[]
  all(): { name: string; color: string; count: number }[]
  namesIn(panel: string): string[]
  countsIn(panel: string): Map<string, number>
  pick(name: string): void
  clear(): void
}

interface Fill {
  readonly name: string
  readonly vars: string[]
  values(filled?: Record<string, string>): Record<string, string>
  copyFilled(): Promise<void>
  close(): void
}

interface RowActions {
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
  const kept = useSnippetFilters(openStore())
  return {
    query: (text): string => {
      if (text !== undefined) kept.query.value = text
      return kept.query.value
    },
    activeTags: () => [...kept.activeTags.value],
    isFiltering: () => kept.isFiltering.value,
    toggleTag: (name): void => {
      kept.toggleTag(name)
    },
    clear: (): void => {
      kept.clearFilters()
    },
    favorites: () => kept.visibleFavorites.value.map((entry) => entry.name),
    others: () => kept.visibleOthers.value.map((entry) => entry.name),
    hasVisible: () => kept.hasVisible.value,
    chips: () => [...kept.tagChips.value]
  }
}

function tagFieldOver(initial?: string[], visibleTags?: number): TagField {
  const kept = useTagInput(openStore(), initial, visibleTags)
  return {
    tags: () => [...kept.tags.value],
    input: (text): string => {
      if (text !== undefined) kept.input.value = text
      return kept.input.value
    },
    tooDeep: () => kept.tooDeep.value,
    canAddMore: () => kept.canAddMore.value,
    suggestions: () => [...kept.suggestions.value],
    tagsWithTyped: () => [...kept.tagsWithTyped.value],
    colorFor: (tag) => kept.colorFor(tag),
    add: (raw): void => {
      kept.add(raw)
    },
    remove: (tag): void => {
      kept.remove(tag)
    },
    isKeyTaken: (key): boolean => {
      const press = keyPress(key)
      kept.onKey(press.event)
      return press.isTaken()
    },
    blur: (): void => {
      kept.onBlur()
    },
    newColors: () => kept.newColors(),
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
  const kept = useTagScopeSearch({ query, scope, tags: () => [...tags] })
  return {
    query: (text) => setOrRead(query, text),
    scope: (path) => setOrRead(scope, path),
    options: () => [...kept.options.value],
    cursor: () => kept.cursor.value,
    pick: kept.pick,
    startHash: kept.startHash,
    openList: kept.openList,
    closeList: kept.closeList,
    isKeyTaken: (key): boolean => {
      const press = keyPress(key)
      kept.onKeydown(press.event)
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
  const kept = useSnippetDrag()
  return {
    dragOf: (entry): ReturnType<Drag['dragOf']> => {
      const put: { flavour: string; text: string }[] = []
      const transfer = {
        effectAllowed: '',
        ['setData']: (flavour: string, text: string): void => void put.push({ flavour, text })
      }
      const press = keyPress('')
      const dragging = {
        ['dataTransfer']: transfer,
        preventDefault: (): void => {
          press.event.preventDefault()
        }
      }
      kept.startDrag(dragging, entry)
      const [first] = put
      return press.isTaken() || !first ? null : { ...first, effectAllowed: transfer.effectAllowed }
    },
    idsIn: (transfer) => kept.snippetIdsIn(transfer as never),
    isSnippetDragType: (transfer) =>
      moduleIsDragType(transfer as never) && kept.isSnippetDragType(transfer as never),
    isSnippetDrag: (transfer) => kept.isSnippetDrag(transfer as never)
  }
}

// ── a row's colour menu ──────────────────────────────────────────────────────

const SWATCH = 'color:'

function targetsOf(entries: ReturnType<typeof snippetMenuEntries>): string[] {
  return entries.flatMap((entry) => {
    if (entry.kind === 'separator') return []
    if (entry.kind === 'action') return [entry.action]
    return entry.choices.map((choice) => `${entry.action}:${choice.id}`)
  })
}

export function openColorMenu(current: string | null): ColorMenu {
  const picked: (string | null)[] = []
  const asked: string[] = []
  const row = {
    name: 'kept',
    secret: false,
    tags: [],
    history: [],
    ...(current ? { color: current } : {})
  }
  const entries = snippetMenuEntries(row, { isShareOffered: false })
  const kept = useRowMenu({
    entries: () => entries,
    onPick: (action): void => {
      if (action.startsWith(SWATCH))
        picked.push(pickedRowColor(current, action.slice(SWATCH.length)))
      else asked.push(action)
    },
    onClose: (): void => void asked.push('close')
  })
  return {
    picked,
    asked,
    targets: targetsOf(entries),
    cursor: () => kept.cursor.value,
    isKeyTaken: (key): boolean => {
      const press = keyPress(key)
      kept.onKeydown(press.event)
      return press.isTaken()
    },
    point: kept.point
  }
}

// ── the window ───────────────────────────────────────────────────────────────

function sidebarTagsOver(): SidebarTags {
  const kept = useSidebarTags(openStore(), sidebarDesk)
  return {
    activeTags: () => [...kept.active.value],
    all: () => [...kept.all.value],
    namesIn: kept.namesIn,
    countsIn: kept.countsIn,
    pick: kept.pick,
    clear: kept.clear
  }
}

function fillOver(): Fill {
  const kept = useSnippetFill(openStore(), fillDesk)
  return {
    name: kept.name,
    vars: kept.vars,
    values: (filled): Record<string, string> => {
      if (filled) kept.values.value = filled
      return { ...kept.values.value }
    },
    copyFilled: kept.copyFilled,
    close: kept.close
  }
}

// A fresh window: an empty library, the script as it is when all is well.
export function openScene(): Scene {
  world.desk = newDesk()
  const library = openLibrary()
  const store = openStore()
  return {
    library,
    desk: world.desk,
    filters: filtersOver,
    tagField: tagFieldOver,
    sidebarTags: sidebarTagsOver,
    fill: fillOver,
    rowActions: (id) => useSnippetRowActions(() => library.entry(id) as never, store, rowDesk),
    followSnippets: (): void => {
      useSnippetDiffSync(store, comparisonDesk)
    },
    watchForDiagrams: (): void => {
      useDiagramWarmup(store, () => {
        world.desk.warmUps += 1
      })
    },
    untilSettled: async (): Promise<void> => {
      await nextTick()
      await new Promise((resolve) => {
        setTimeout(resolve, 0)
      })
    }
  }
}
