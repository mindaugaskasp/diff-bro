import { type Ref, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { iconUnit, labelledWidths, observeRow, otherWidth, reclaimable } from './barMeasures'
import { foldedIds } from './foldedIds'
import { iconBarWidths } from './iconBarWidths'

interface BarRow {
  readonly id: string
  readonly isPinned: boolean
  readonly isLabelled?: boolean
}

interface BarWiring {
  readonly rows: () => readonly BarRow[]
  // Least important first.
  readonly order: () => readonly string[]
  // Changes when the bar must be measured again.
  readonly signature: () => string
}

interface BarElements {
  // The scrolling row, whose client width is the budget.
  readonly host: Readonly<Ref<HTMLElement | null>>
  // The action group in it, whose children carry data-action.
  readonly group: Readonly<Ref<HTMLElement | null>>
}

function foldsOf(row: HTMLElement, group: HTMLElement, wiring: BarWiring): string[] {
  const current = wiring.rows()
  const unit = iconUnit(group)
  const labelled = labelledWidths(
    group,
    current.filter((bar) => bar.isLabelled === true).map((bar) => bar.id)
  )
  return foldedIds({
    widths: iconBarWidths({ ids: current.map((bar) => bar.id), unit, labelled }),
    available: row.clientWidth - otherWidth(row, group) + reclaimable(row),
    order: wiring.order(),
    pinned: current.filter((bar) => bar.isPinned).map((bar) => bar.id),
    trigger: unit
  })
}

function watchRowSize(
  ...[{ host, group }, measure, remeasure]: [BarElements, () => void, () => Promise<void>]
): void {
  const watching: { observer: ResizeObserver | null; isGone: boolean } = {
    observer: null,
    isGone: false
  }
  onMounted(async () => {
    await remeasure()
    // The component can be gone by the time the tick returns; an observer
    // attached then would never be let go.
    if (!watching.isGone && host.value && group.value) {
      watching.observer = observeRow(host.value, group.value, measure)
    }
  })
  onBeforeUnmount(() => {
    watching.isGone = true
    watching.observer?.disconnect()
  })
}

// Which of the toolbar's actions fold into its overflow menu at the width
// it has.
export function useToolbarOverflow(
  { host, group }: BarElements,
  wiring: BarWiring
): { folded: Ref<string[]>; measure: () => void; remeasure: () => Promise<void> } {
  const folded = ref<string[]>([])
  const measure = (): void => {
    if (host.value && group.value) folded.value = foldsOf(host.value, group.value, wiring)
  }
  const remeasure = async (): Promise<void> => {
    folded.value = []
    await nextTick()
    measure()
  }
  watchRowSize({ host, group }, measure, remeasure)
  watch(wiring.signature, remeasure)
  return { folded, measure, remeasure }
}
