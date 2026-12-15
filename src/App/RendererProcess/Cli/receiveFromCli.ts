import type { SideName } from '../Comparison/SideName'
import { t } from '../../../Shared/Ui/Locale/t'
import type { CliComparison } from './CliComparing'
import { isLoadedSide } from './isLoadedSide'
import { sideOf } from '../Comparison/sideOf'
import { stringOf } from '../ErrorLog/stringOf'

const fileNameOf = (path: unknown): string => stringOf(path).replace(/^.*[\\/]/, '')

// One side of a launch: a file main already read arrives whole, since a temp
// copy would need a home file reads may reach. A path from a shell is not one
// the app chose, so its read may fail outright.
export async function receiveFromCli(
  diff: Pick<CliComparison, 'receive' | 'showNotice'>,
  side: SideName,
  path: unknown
): Promise<void> {
  if (isLoadedSide(path)) {
    diff.receive(side, path)
    return
  }
  try {
    diff.receive(side, sideOf(await window.api.readFile(stringOf(path))))
  } catch {
    diff.showNotice(t('diffNotices.couldNotOpen', { name: fileNameOf(path) }))
  }
}
