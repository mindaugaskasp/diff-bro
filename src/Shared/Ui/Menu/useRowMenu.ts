import { type ComputedRef, type Ref, computed, ref } from 'vue'
import type { RowMenuEntry } from './RowMenuEntry'

interface Target {
  readonly action: string
  readonly isOff: boolean
}

interface MenuPorts {
  readonly entries: () => readonly RowMenuEntry[]
  readonly onPick: (action: string) => void
  readonly onClose: () => void
}

interface Placed {
  readonly entry: RowMenuEntry
  readonly start: number
}

type Pressed = Pick<KeyboardEvent, 'key' | 'preventDefault' | 'stopPropagation'>

export interface RowMenu {
  readonly cursor: Ref<number>
  readonly placed: ComputedRef<readonly Placed[]>
  readonly onKeydown: (pressed: Pressed) => void
  readonly point: (index: number) => void
}

function targetsOf(entry: RowMenuEntry): Target[] {
  if (entry.kind === 'action') return [{ action: entry.action, isOff: entry.isDisabled === true }]
  if (entry.kind === 'separator') return []
  return entry.choices.map((choice) => ({ action: `${entry.action}:${choice.id}`, isOff: false }))
}

function placedOf(entries: readonly RowMenuEntry[]): Placed[] {
  let next = 0
  return entries.map((entry) => {
    const start = next
    next += targetsOf(entry).length
    return { entry, start }
  })
}

interface Walk {
  readonly cursor: () => number
  readonly point: (index: number) => void
  readonly targets: ComputedRef<readonly Target[]>
  readonly ports: MenuPorts
}

function menuSteps({ cursor, point, targets, ports }: Walk): Map<string, () => void> {
  const open = (): number[] =>
    targets.value.flatMap((target, place) => (target.isOff ? [] : [place]))
  const first = (): number => open().at(0) ?? cursor()
  const last = (): number => open().at(-1) ?? cursor()
  const forward = (): void => {
    point(open().find((place) => place > cursor()) ?? first())
  }
  const back = (): void => {
    point(open().findLast((place) => place < cursor()) ?? last())
  }
  const apply = (): void => {
    const target = targets.value[cursor()]
    if (target && !target.isOff) ports.onPick(target.action)
  }
  const steps = new Map<string, () => void>([['Escape', ports.onClose]])
  for (const key of ['ArrowRight', 'ArrowDown']) steps.set(key, forward)
  for (const key of ['ArrowLeft', 'ArrowUp']) steps.set(key, back)
  for (const key of ['Enter', ' ']) steps.set(key, apply)
  steps.set('Home', () => {
    point(first())
  })
  steps.set('End', () => {
    point(last())
  })
  return steps
}

export function useRowMenu(ports: MenuPorts): RowMenu {
  const targets = computed(() => ports.entries().flatMap(targetsOf))
  const cursor = ref(
    Math.max(
      0,
      targets.value.findIndex((target) => !target.isOff)
    )
  )
  const point = (index: number): void => {
    cursor.value = index
  }
  const steps = menuSteps({ cursor: () => cursor.value, point, targets, ports })
  // Escape would otherwise reach a dialog behind, and the arrows the row list.
  const onKeydown = (pressed: Pressed): void => {
    const step = steps.get(pressed.key)
    if (!step) return
    pressed.preventDefault()
    pressed.stopPropagation()
    step()
  }
  return { cursor, placed: computed(() => placedOf(ports.entries())), onKeydown, point }
}
