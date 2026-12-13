import { closestOf } from './closestOf'
import type { WindowDrop } from './WindowDrop'

const halfUnder = (dropped: WindowDrop): 'left' | 'right' | null => {
  const halves: unknown = closestOf(dropped.target, '[data-drop-halves]')
  const measure: unknown = Reflect.get(Object(halves), 'getBoundingClientRect')
  if (typeof measure !== 'function') return null
  const box: unknown = Reflect.apply(measure, halves, [])
  const left = Number(Reflect.get(Object(box), 'left'))
  const width = Number(Reflect.get(Object(box), 'width'))
  return dropped.clientX < left + width / 2 ? 'left' : 'right'
}

// The side a drop targets: a pane label's, or the half of an open
// comparison under the pointer.
export function dropSide(dropped: WindowDrop): 'left' | 'right' | null {
  const labelled: unknown = closestOf(dropped.target, '[data-side]')
  const side: unknown = Reflect.get(Object(Reflect.get(Object(labelled), 'dataset')), 'side')
  return side === 'left' || side === 'right' ? side : halfUnder(dropped)
}
