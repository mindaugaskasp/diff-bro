const widthOf = (element: Element): number => Math.ceil(element.getBoundingClientRect().width)
const columnGapOf = (element: Element): number =>
  Number.parseFloat(getComputedStyle(element).columnGap) || 0

// The labelled actions' measured widths: only a labelled primary is
// measured, and it never folds.
export function labelledWidths(group: HTMLElement, ids: readonly string[]): Record<string, number> {
  const gap = columnGapOf(group)
  return Object.fromEntries(
    ids.flatMap((id) => {
      const child = group.querySelector(`[data-action="${id}"]`)
      const width = child ? widthOf(child) : 0
      return width > 0 ? [[id, width + gap]] : []
    })
  )
}

// An icon costs the size scale, not a measurement of something not drawn:
// a hidden ghost trigger scrolled the window sideways by its own width.
export function iconUnit(group: HTMLElement): number {
  const height = Number.parseFloat(getComputedStyle(group).getPropertyValue('--control-h-sm')) || 0
  return height + columnGapOf(group)
}

// What the row spends on everything that is not an action, summed from
// the siblings: scrollWidth never reports less than clientWidth, which
// made every control fold at any width.
export function otherWidth(row: HTMLElement, group: HTMLElement): number {
  const children = [...row.children]
  const others = children.filter((child) => child !== group)
  const sum = others.reduce((total, child) => total + widthOf(child), 0)
  return sum + columnGapOf(row) * Math.max(0, children.length - 1)
}

const tabStripOf = (row: HTMLElement): Element | null =>
  row.closest('.topbar')?.querySelector('.diff-tabs') ?? null

// What the tab strip beside the bar can still give back above its floor.
export function reclaimable(row: HTMLElement): number {
  const tabs = tabStripOf(row)
  if (!tabs) return 0
  const floor = Number.parseFloat(getComputedStyle(tabs).minWidth) || 0
  return Math.max(0, widthOf(tabs) - floor)
}

// The row and its siblings are watched, the action group not: folding
// changes its width, and watching that is a feedback loop. The View
// button's count chip changes a sibling on its own.
export function observeRow(
  ...[row, group, onResize]: [HTMLElement, HTMLElement, () => void]
): ResizeObserver | null {
  if (typeof ResizeObserver !== 'function') return null
  const observer = new ResizeObserver(onResize)
  observer.observe(row)
  for (const child of row.children) if (child !== group) observer.observe(child)
  const tabs = tabStripOf(row)
  if (tabs) observer.observe(tabs)
  return observer
}
