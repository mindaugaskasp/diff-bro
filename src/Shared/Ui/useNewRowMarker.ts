import { nextTick, onScopeDispose, watch } from 'vue'
import { NEW_ROW_TTL_MS } from './newRowTtlMs'

interface NewRowMarking {
  // The store's last created id.
  readonly markedId: () => string | null
  // 'elsewhere' means another section owns the row: two sections watching
  // one store key never fight over it.
  readonly locate: (id: string) => 'visible' | 'filtered' | 'elsewhere'
  readonly retire: () => void
  // The row exists, but a filter excludes it.
  readonly onHidden?: (id: string) => void
  // Expands a collapsed section.
  readonly open?: () => void
}

async function reveal(marking: NewRowMarking, id: string): Promise<void> {
  marking.open?.()
  await nextTick()
  document.querySelector(`[data-new-row="${id}"]`)?.scrollIntoView({ block: 'nearest' })
}

// Reveals and retires the row just created, in one sidebar section.
export function useNewRowMarker(marking: NewRowMarking): void {
  const timer = { id: 0 }
  const stop = (): void => {
    window.clearTimeout(timer.id)
    timer.id = 0
  }
  watch(
    marking.markedId,
    async (id) => {
      stop()
      if (!id) return
      const where = marking.locate(id)
      if (where === 'elsewhere') return
      timer.id = window.setTimeout(marking.retire, NEW_ROW_TTL_MS)
      // Clearing a search or tag would undo what the person asked for.
      if (where === 'filtered') marking.onHidden?.(id)
      else await reveal(marking, id)
    },
    { flush: 'post' }
  )
  onScopeDispose(stop)
}
