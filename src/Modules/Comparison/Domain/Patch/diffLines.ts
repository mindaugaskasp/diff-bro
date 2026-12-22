import { err } from '../../../../Shared/Kernel/err'
import { ok } from '../../../../Shared/Kernel/ok'
import type { Result } from '../../../../Shared/Kernel/Result'
import type { DiffLine } from './DiffLine'
import { lcsEdits } from './lcsEdits'
import { MAX_DIFF_LINES } from './maxDiffLines'
import { splitDiffLines } from './splitDiffLines'
import type { DiffEdit } from './DiffEdit'

function numberedLines(edits: readonly DiffEdit[]): DiffLine[] {
  let [oldNo, newNo] = [1, 1]
  return edits.map((edit) => {
    const [isOld, isNew] = [edit.sign !== '+', edit.sign !== '-']
    const line = { ...edit, oldNo: isOld ? oldNo : null, newNo: isNew ? newNo : null }
    oldNo += Number(isOld)
    newNo += Number(isNew)
    return line
  })
}

// Every line of two texts, aligned. It is what the patch and the HTML page
// are both written from.
export function diffLines(leftText: string, rightText: string): Result<DiffLine[], 'too-large'> {
  const [left, right] = [splitDiffLines(leftText), splitDiffLines(rightText)]
  if (left.length > MAX_DIFF_LINES || right.length > MAX_DIFF_LINES) return err('too-large')
  return ok(numberedLines(lcsEdits(left, right)))
}
