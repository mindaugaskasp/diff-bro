// Where a row's colour menu opens: at the pointer, or, for the ContextMenu
// key or Shift+F10, which carry no pointer, under the row's leading edge.
export function colorMenuAnchor(pressed: MouseEvent, row: Element): { x: number; y: number } {
  if (pressed.clientX !== 0 || pressed.clientY !== 0)
    return { x: pressed.clientX, y: pressed.clientY }
  const { left, bottom } = row.getBoundingClientRect()
  return { x: left, y: bottom }
}
