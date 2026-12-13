import { metaIndexOf } from '../Sheet/metaIndexOf'
import type { Sheet } from '../Sheet/Sheet'
import type { SheetState } from './SheetDiff'

type Side = Sheet | null

const hasFormula = (sheet: Side): boolean =>
  sheet?.cells.some(([, , meta]) => Boolean(meta.formula)) ?? false

const isHiddenSheet = (sheet: Side): boolean => sheet?.isHidden === true

const hiddenRowsOf = (sheet: Side): Set<number> => new Set(sheet?.hiddenRows)

export function sheetStateOf(left: Side, right: Side): SheetState {
  const sides = [left, right]
  return {
    isHidden: sides.some(isHiddenSheet),
    hasFormulas: sides.some(hasFormula),
    leftMeta: metaIndexOf(left),
    rightMeta: metaIndexOf(right),
    leftHidden: hiddenRowsOf(left),
    rightHidden: hiddenRowsOf(right)
  }
}
