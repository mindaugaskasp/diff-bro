import { type Ref, ref } from 'vue'
import { rowColorId } from '../../Domain/RowColor/rowColorId'
import { ROW_COLORS } from '../../Domain/RowColor/rowColors'

// The targets, in order: the six colours, None, then Secret.
const CLEAR_INDEX = ROW_COLORS.length
const SECRET_INDEX = CLEAR_INDEX + 1
const TARGETS = SECRET_INDEX + 1

interface MenuPorts {
  // The row's colour when the menu opened.
  readonly current: () => string | null | undefined
  // Applies and closes.
  readonly onPick: (color: string | null) => void
  readonly onSecret: () => void
  readonly onClose: () => void
}

type Pressed = Pick<KeyboardEvent, 'key' | 'preventDefault' | 'stopPropagation'>

export interface RowColorMenu {
  readonly cursor: Ref<number>
  readonly clearIndex: number
  readonly secretIndex: number
  readonly colors: typeof ROW_COLORS
  readonly onKeydown: (pressed: Pressed) => void
  readonly choose: (color: string | null) => void
  readonly point: (index: number) => void
}

// The applied colour's place, or None when the row has none: opening the
// menu puts the cursor on what the row already is.
function indexOf(color: string | null | undefined): number {
  const place = ROW_COLORS.findIndex((kept) => kept.id === rowColorId(color))
  return place === -1 ? CLEAR_INDEX : place
}

type Pointing = Pick<RowColorMenu, 'cursor' | 'choose' | 'point'>

// What each key does to the cursor, or to the row through it.
function menuSteps(pointing: Pointing, ports: MenuPorts): Map<string, () => void> {
  const { cursor, choose, point } = pointing
  const apply = (): void => {
    if (cursor.value === SECRET_INDEX) ports.onSecret()
    else choose(ROW_COLORS[cursor.value]?.id ?? null)
  }
  const forward = (): void => {
    point((cursor.value + 1) % TARGETS)
  }
  const back = (): void => {
    point((cursor.value - 1 + TARGETS) % TARGETS)
  }
  const steps = new Map<string, () => void>([['Escape', ports.onClose]])
  for (const key of ['ArrowRight', 'ArrowDown']) steps.set(key, forward)
  for (const key of ['ArrowLeft', 'ArrowUp']) steps.set(key, back)
  for (const key of ['Enter', ' ']) steps.set(key, apply)
  steps.set('Home', () => {
    point(0)
  })
  steps.set('End', () => {
    point(SECRET_INDEX)
  })
  return steps
}

// The colour popover's keyboard: which target the cursor is on, and what
// each key does to it.
export function useRowColorMenu(ports: MenuPorts): RowColorMenu {
  const cursor = ref(indexOf(ports.current()))
  // Picking the colour the row already has clears it.
  const choose = (color: string | null): void => {
    ports.onPick(color === rowColorId(ports.current()) ? null : color)
  }
  const point = (index: number): void => {
    cursor.value = index
  }
  const steps = menuSteps({ cursor, choose, point }, ports)
  // Escape would otherwise reach the dialog behind the sidebar, and the
  // arrows would step the row list underneath.
  const onKeydown = (pressed: Pressed): void => {
    const step = steps.get(pressed.key)
    if (!step) return
    pressed.preventDefault()
    pressed.stopPropagation()
    step()
  }
  const [clearIndex, secretIndex] = [CLEAR_INDEX, SECRET_INDEX]
  return { cursor, clearIndex, secretIndex, colors: ROW_COLORS, onKeydown, choose, point }
}
