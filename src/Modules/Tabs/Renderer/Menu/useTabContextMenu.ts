import { type ComputedRef, type Ref, computed, ref } from 'vue'
import { nextEnabledIndex } from '../../Domain/Menu/nextEnabledIndex'
import { tabMenuItems } from '../../Domain/Menu/tabMenuItems'
import { type MenuKeyPress, type MenuRun, menuKeyHandler } from './menuKeyHandler'
import { menuPlace } from './menuPlace'
import type { TabMenuItem } from '../../Domain/Menu/TabMenuItem'

interface Point {
  readonly x: number
  readonly y: number
}

interface TabContextMenu {
  readonly anchorId: Ref<string | null>
  readonly place: Ref<Point>
  readonly cursor: Ref<number>
  readonly items: ComputedRef<TabMenuItem[]>
  readonly isOpen: ComputedRef<boolean>
  show: (id: string, point: Point, isFromKeyboard?: boolean) => void
  close: () => void
  move: (delta: number) => void
  keyHandler: (run: MenuRun) => (pressed: MenuKeyPress) => void
}

// The menu of a tab: whether it is open, where, and what the keys do in
// it. What it offers is the Domain's to say.
export function useTabContextMenu(
  tabsOf: () => readonly { readonly id: string }[]
): TabContextMenu {
  const anchorId = ref<string | null>(null)
  const place = ref<Point>({ x: 0, y: 0 })
  const cursor = ref(-1)
  const items = computed(() => tabMenuItems(tabsOf(), anchorId.value))
  const isOpen = computed(() => items.value.length > 0)
  const close = (): void => {
    anchorId.value = null
    cursor.value = -1
  }
  const menu = { anchorId, place, cursor, items, isOpen, close }
  return {
    ...menu,
    show: (id, point, isFromKeyboard = false): void => {
      const rows = tabMenuItems(tabsOf(), id)
      if (rows.length === 0) return
      anchorId.value = id
      place.value = menuPlace(rows, point)
      cursor.value = isFromKeyboard ? nextEnabledIndex(rows, -1, 1) : -1
    },
    move: (delta): void => {
      cursor.value = nextEnabledIndex(items.value, cursor.value, delta)
    },
    keyHandler: menuKeyHandler(menu)
  }
}
