import { oneSidedDiff } from './oneSidedDiff'
import type { Sheet } from './Sheet'
import type { DiffChoices, SheetDiff } from './SheetDiff'
import { SheetDiffFactory } from './SheetDiffFactory'

// Pairs two workbooks' sheets by name: the left file's sheets in their order,
// then the sheets only the right file has.
export function diffSheets(
  leftSheets: readonly Sheet[],
  rightSheets: readonly Sheet[],
  choices: DiffChoices = {}
): SheetDiff[] {
  const factory = new SheetDiffFactory(choices)
  const rightByName = new Map(rightSheets.map((sheet) => [sheet.name, sheet]))
  const fromLeft = leftSheets.map((left) => {
    const right = rightByName.get(left.name)
    return right ? factory.diffOfPair(left, right) : oneSidedDiff(left, 'left')
  })
  const leftNames = new Set(leftSheets.map((sheet) => sheet.name))
  const onlyRight = rightSheets.filter((sheet) => !leftNames.has(sheet.name))
  return [...fromLeft, ...onlyRight.map((sheet) => oneSidedDiff(sheet, 'right'))]
}
