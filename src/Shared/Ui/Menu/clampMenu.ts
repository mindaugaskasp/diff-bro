const MENU_MARGIN = 4

interface Placing {
  readonly x: number
  readonly y: number
  readonly menu: { readonly w: number; readonly h: number }
  readonly view: { readonly w: number; readonly h: number }
}

const placeInside = (...[place, size, extent]: [number, number, number]): number =>
  Math.max(MENU_MARGIN, Math.min(place, extent - size - MENU_MARGIN))

// Where a menu opens: at the pointer, pulled back inside the window when it
// would be cut off.
export function clampMenu({ x, y, menu, view }: Placing): { x: number; y: number } {
  return { x: placeInside(x, menu.w, view.w), y: placeInside(y, menu.h, view.h) }
}
