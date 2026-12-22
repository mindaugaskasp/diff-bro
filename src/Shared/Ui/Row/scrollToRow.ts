import { rowScrollTop } from '../../Kernel/rowScrollTop'

interface ListedRow {
  readonly index: number
  readonly rowHeight: number
  readonly lead?: number
}

// By index: a windowed list has not drawn the row there is to find. The
// box tells of a scroll a frame late, so whoever windows it is told now.
export function scrollToRow(box: Element | null, row: ListedRow): void {
  if (!box) return
  const scrollTop = rowScrollTop({
    ...row,
    scrollTop: box.scrollTop,
    viewportHeight: box.clientHeight
  })
  Object.assign(box, { scrollTop })
  box.dispatchEvent(new Event('scroll'))
}
