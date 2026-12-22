import type { SheetGrid } from './SheetGrid'
export interface Sheet extends SheetGrid {
  readonly name: string
  readonly isHidden: boolean
}

export interface Workbook {
  readonly sheets: readonly Sheet[]
}
