import { oneSidedDiff } from './oneSidedDiff'
import type { Sheet } from '../Sheet/Sheet'
import type { SheetDiff } from './SheetDiff'
import { SheetDiffFactory } from './SheetDiffFactory'
import type { DiffChoices } from './DiffChoices'

// The left file's sheets in their order, then the ones only the right has.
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
