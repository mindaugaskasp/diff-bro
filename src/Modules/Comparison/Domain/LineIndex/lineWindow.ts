import type { Result } from '../../../../Shared/Kernel/Result'
import { err } from '../../../../Shared/Kernel/err'
import { ok } from '../../../../Shared/Kernel/ok'
import { MAX_WINDOW_ROWS } from './maxWindowRows'

export interface LineWindow {
  readonly side: 'left' | 'right'
  // Lines [from, to) of that side.
  readonly from: number
  readonly to: number
}

const isWholeNumber = (asked: unknown): asked is number =>
  typeof asked === 'number' && Number.isInteger(asked) && asked >= 0

const isSide = (asked: unknown): asked is LineWindow['side'] =>
  asked === 'left' || asked === 'right'

const isInRange = (...[from, until, count]: [number, number, number]): boolean =>
  until > from && until - from <= MAX_WINDOW_ROWS && until <= count

// A request for some lines of one side, checked against how many that side
// has. Out of range is refused and not clamped: a clamp turns a window's bug
// into a silently wrong window, and this is the one call that decides which
// bytes of a person's file are read.
export function lineWindow(
  asked: unknown,
  counts: { readonly left: number; readonly right: number }
): Result<LineWindow, 'bad-args' | 'bad-range'> {
  const [side, from, until] = ['side', 'from', 'to'].map((name): unknown =>
    Reflect.get(Object(asked), name)
  )
  if (!isSide(side) || !isWholeNumber(from) || !isWholeNumber(until)) return err('bad-args')
  return isInRange(from, until, counts[side]) ? ok({ side, from, to: until }) : err('bad-range')
}
