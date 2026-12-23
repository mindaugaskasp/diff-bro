import { type ComputedRef, type Ref, computed, reactive, ref, watch } from 'vue'
import { sectionWindow } from '../../Kernel/sectionWindow'
import { type WindowedRow, windowedRows } from '../../Kernel/windowedRows'
import type { RowViewport } from './RowViewport'

interface Identified {
  readonly id?: string | undefined
}

interface Section<TEntry extends Identified> {
  readonly rows: Readonly<Ref<HTMLElement | null>>
  readonly items: () => readonly TEntry[]
  readonly viewport: RowViewport
  // A row the list draws wherever it is scrolled to.
  readonly kept: () => string | null | undefined
}

type Holding = Readonly<
  Record<'focusin' | 'focusout' | 'dragstart' | 'dragend', (raised: Event) => void>
>

const idOf = <TEntry extends Identified>(line: WindowedRow<TEntry> | undefined): string =>
  line && 'entry' in line ? (line.entry.id ?? '') : ''

// Which of the list's own children an event came through.
function placeOf(rows: HTMLElement | null, raised: Event): number {
  const path = raised.composedPath()
  return [...(rows?.children ?? [])].findIndex((child) => path.includes(child))
}

// How far below the top of the box the rows begin, read again whenever the
// box moves or the list changes.
function useTop<TEntry extends Identified>(section: Section<TEntry>): Ref<number | null> {
  const top = ref<number | null>(null)
  const place = (): void => {
    const frame = section.viewport.frame.value
    const rows = section.rows.value
    top.value = frame && rows ? rows.getBoundingClientRect().top - frame.top : null
  }
  watch([section.viewport.frame, section.rows, (): number => section.items().length], place, {
    flush: 'post',
    immediate: true
  })
  return top
}

interface Held {
  focused: string
  dragged: string
}

function keptPlaces<TEntry extends Identified>(
  section: Section<TEntry>,
  held: Held
): ComputedRef<number[]> {
  return computed(() => {
    const ids = new Set([held.focused, held.dragged, section.kept() ?? ''].filter(Boolean))
    if (ids.size === 0) return []
    return section.items().flatMap((entry, place) => (ids.has(entry.id ?? '') ? [place] : []))
  })
}

function linesOf<TEntry extends Identified>(
  section: Section<TEntry>,
  held: Held
): ComputedRef<WindowedRow<TEntry>[]> {
  const { viewport } = section
  const top = useTop(section)
  const kept = keptPlaces(section, held)
  const range = computed(() =>
    sectionWindow({
      total: section.items().length,
      rowHeight: viewport.rowHeight.value,
      top: top.value,
      viewportHeight: viewport.frame.value?.height ?? 0
    })
  )
  // Apart, so that a scroll inside one window draws nothing again.
  const edges = { start: computed(() => range.value.start), end: computed(() => range.value.end) }
  return computed(() =>
    windowedRows({
      items: section.items(),
      start: edges.start.value,
      end: edges.end.value,
      rowHeight: viewport.rowHeight.value,
      kept: kept.value
    })
  )
}

// One list of a tree in a shared box, drawn only where it shows. A row that
// holds the focus or is being dragged stays drawn: taken out, the focus would
// drop to the page and the drag would never end.
export function useSectionRows<TEntry extends Identified>(
  section: Section<TEntry>
): { lines: ComputedRef<WindowedRow<TEntry>[]>; holding: Holding } {
  const held = reactive<Held>({ focused: '', dragged: '' })
  const lines = linesOf(section, held)
  const rowAt = (raised: Event): string => idOf(lines.value[placeOf(section.rows.value, raised)])
  return {
    lines,
    holding: {
      focusin: (raised): void => {
        held.focused = rowAt(raised)
      },
      focusout: (): void => {
        held.focused = ''
      },
      dragstart: (raised): void => {
        held.dragged = rowAt(raised)
      },
      dragend: (): void => {
        held.dragged = ''
      }
    }
  }
}
