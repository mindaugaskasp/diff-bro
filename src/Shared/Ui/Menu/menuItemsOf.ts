// The rows of one menu, without those of the submenus inside it.
export function menuItemsOf(menu: Element | null | undefined): HTMLElement[] {
  if (!menu) return []
  return [...menu.querySelectorAll<HTMLElement>('[role="menuitem"]')].filter(
    (row) => row.closest('[role="menu"]') === menu
  )
}
