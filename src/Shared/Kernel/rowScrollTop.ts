interface RowInBox {
  readonly index: number
  readonly rowHeight: number
  readonly scrollTop: number
  readonly viewportHeight: number
  // What stands over the first row and stays put: a header that sticks.
  readonly lead?: number
}

// Where a box scrolls to so a row of its list is in sight: nowhere, when it already is.
export function rowScrollTop(row: RowInBox): number {
  const { index, rowHeight, scrollTop, viewportHeight, lead = 0 } = row
  const top = lead + index * rowHeight
  const isInSight = top >= scrollTop + lead && top + rowHeight <= scrollTop + viewportHeight
  return isInSight ? scrollTop : Math.max(0, top - (viewportHeight - rowHeight) / 2)
}
