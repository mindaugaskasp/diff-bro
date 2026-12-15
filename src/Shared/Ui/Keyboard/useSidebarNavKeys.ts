import type { Ref } from 'vue'

const STEP: Readonly<Partial<Record<string, number>>> = {
  ArrowRight: 1,
  ArrowLeft: -1,
  ArrowDown: 1,
  ArrowUp: -1
}

function nextOf(
  pressed: KeyboardEvent,
  ids: readonly string[],
  current: string
): string | undefined {
  const step = STEP[pressed.key]
  if (step !== undefined) return ids[(ids.indexOf(current) + step + ids.length) % ids.length]
  if (pressed.key === 'Home') return ids[0]
  return pressed.key === 'End' ? ids.at(-1) : undefined
}

// The keys of the sidebar's segmented control: arrows move and wrap, Home
// and End jump.
export function useSidebarNavKeys(
  ...[ids, current, select]: [
    Readonly<Ref<readonly string[]>>,
    Readonly<Ref<string>>,
    (id: string) => void
  ]
): (pressed: KeyboardEvent) => void {
  return (pressed) => {
    const next = nextOf(pressed, ids.value, current.value)
    if (next === undefined) return
    pressed.preventDefault()
    select(next)
  }
}
