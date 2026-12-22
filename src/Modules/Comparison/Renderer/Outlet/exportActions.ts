import { t } from '../../../../Shared/Ui/Locale/t'
import { comparedSides } from '../../Domain/Side/comparedSides'
import { diffToHtml } from '../../Domain/Patch/diffToHtml'
import { STREAMED_LIMITS } from '../../Domain/Toolbar/streamedLimits'
import type { ComparisonSelf } from '../ComparisonStore/ComparisonStore'
import type { ComparisonStorePorts } from '../ComparisonStore/ComparisonStorePorts'
import type { OutletActions } from '../ComparisonStore/OutletActions'

type Exporting = Pick<OutletActions, 'exportDiff' | 'exportChangeRegister'>

const textOf = (held: unknown): string => (typeof held === 'string' ? held : '')

// The page of a comparison, or the key of why there is none to write.
function pageOf(self: ComparisonSelf): { text: string; name: string } | string {
  if (self.isStreamed()) return STREAMED_LIMITS.exportHtml
  const [left, right] = comparedSides(self)
  const [leftText, rightText] = [textOf(left.content), textOf(right.content)]
  if (leftText === '' && rightText === '') return 'diffNotices.nothingToExportYet'
  const page = diffToHtml(leftText, rightText, { leftName: left.name, rightName: right.name })
  if (!page.ok) return 'diffNotices.thisComparisonIsTooLarge'
  return { text: page.value, name: `${left.name}-vs-${right.name}` }
}

// What an export says: where it went, that it could not go there, or nothing for a closed dialog.
function exportedNotice(
  exported: { ok: boolean; isUnwritable?: boolean },
  savedKey: string
): string {
  if (exported.ok) return savedKey
  return exported.isUnwritable === true ? 'exportNotices.notWritten' : ''
}

const registerName = (self: ComparisonSelf): string =>
  `${self.left?.name ?? 'left'}-vs-${self.right?.name ?? 'right'}-changes`

export function exportActions(ports: ComparisonStorePorts): Exporting & ThisType<ComparisonSelf> {
  return {
    // The page is built here; main only saves it.
    async exportDiff(): Promise<void> {
      const page = pageOf(this)
      if (typeof page === 'string') {
        this.showNotice(t(page))
        return
      }
      const exported = await ports.outlet.exportText({ ...page, format: 'html' })
      const notice = exportedNotice(exported, 'diffNotices.exportedDiffToHTML')
      if (notice !== '') this.showNotice(t(notice))
    },
    // The changes of a grid as a table a reviewer takes away.
    async exportChangeRegister({ count, text }): Promise<void> {
      if (count === 0) {
        this.showNotice(t('diffNotices.noChangesToExport'))
        return
      }
      const asked = { text, format: 'csv', name: registerName(this) }
      const exported = await ports.outlet.exportText(asked)
      const notice = exportedNotice(exported, 'diffNotices.exportedChanges')
      if (notice !== '') this.showNotice(t(notice, { n: count }))
    }
  }
}
