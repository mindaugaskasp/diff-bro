import { tabsFullMessage } from '../../../Modules/Cli/renderer'
import type { SideName } from '../Comparison/SideName'
import { MAX_TABS } from '../../../Modules/Tabs/renderer'
import type { CliComparing } from './CliComparing'
import { receiveFromCli } from './receiveFromCli'

const SIDES: readonly SideName[] = ['left', 'right']

const isPresent = (found: unknown): found is string | object =>
  typeof found === 'string' || (typeof found === 'object' && found !== null)

// Every launch refused so far, not only this one: git calls the tool once per
// conflicted file and moves on without reading the answer.
function refuse({ diff }: CliComparing, files: readonly unknown[]): void {
  const blockedFiles = [...diff.blockedFiles, ...files].filter(isPresent)
  diff.$patch({ blockedFiles, cliBlocked: tabsFullMessage(blockedFiles, MAX_TABS) })
}

// `diffbro <file> [file]`. Whether there is room comes from the live
// comparison: the active tab's snapshot is taken only when tabs switch.
export async function compareFromCli(
  stores: CliComparing,
  files: readonly unknown[],
  isTransient: boolean
): Promise<void> {
  const { diff, tabs } = stores
  if (diff.left || diff.right) {
    if (!tabs.canHost(isTransient)) {
      refuse(stores, files)
      return
    }
    tabs.newTab({ transient: isTransient })
  }
  tabs.markActiveTransient(isTransient)
  for (const [index, side] of SIDES.entries()) {
    if (index < files.length) await receiveFromCli(diff, side, files[index])
  }
}
