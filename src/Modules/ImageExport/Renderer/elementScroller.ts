import type { Scroller } from './Scroller'

// Whole screens of columns past the right edge. A join only scrolls down,
// so a view wider than its box is cut there: the count is said so that
// the loss is not silent.
function hiddenScreens(box: Element | null): number {
  if (!box || box.clientWidth === 0) return 0
  return Math.max(0, Math.ceil((box.scrollWidth - box.clientWidth) / box.clientWidth))
}

// A scroller over a plain scrolling element: the grids, a list of rows,
// anything that is no editor. It is asked for anew each time, since the
// element outlives no drawing again, and it has no selection: picking
// lines is an editor's idea.
export function elementScroller(elementOf: () => Element | null): Scroller {
  return {
    contentHeight: () => elementOf()?.scrollHeight ?? 0,
    viewportHeight: () => elementOf()?.clientHeight ?? 0,
    scrollTop: () => elementOf()?.scrollTop ?? 0,
    scrollTo: (top): void => {
      const box = elementOf()
      if (box) box.scrollTop = top
    },
    viewportElement: () => elementOf(),
    selection: () => null,
    hiddenColumns: () => hiddenScreens(elementOf())
  }
}
