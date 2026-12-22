import { t } from '../../../Shared/Ui/Locale/t'
import { refusalKey } from '../Domain/Sealing/refusalKey'
import type { Self, ShareActions, SharingStorePorts } from './SharingStore'
import type { ArrivalOutcome } from './StorePorts'

type Arriving = Pick<ShareActions, 'importShared' | 'receiveDroppedDiff'>
type Arrived = Extract<ArrivalOutcome, { kind: 'arrived' }>

// The one that arrived, or null once a refusal has been said.
function arrivedOr({ desk }: SharingStorePorts, outcome: ArrivalOutcome): Arrived | null {
  if (outcome.kind === 'refused') {
    desk.showNotice(t(refusalKey(outcome.code, 'shareErrors.importFailed')))
  }
  return outcome.kind === 'arrived' ? outcome : null
}

async function openArrived({ vault, desk }: SharingStorePorts, { id }: Arrived): Promise<void> {
  if (id === null) return
  const payload = await vault.load(id)
  if (payload) desk.restore(payload, id)
}

export function arrivalActions(ports: SharingStorePorts): Arriving & ThisType<Self> {
  const { vault, desk } = ports
  return {
    // Opened only when nothing is on screen: with a diff loaded, the view is
    // kept and the one that arrived waits among the external diffs.
    async importShared(): Promise<void> {
      const arrived = arrivedOr(ports, await vault.importShared())
      if (!arrived) return
      const { name, from } = arrived
      if (desk.hasActive()) {
        desk.showNotice(t('shareNotices.importedKept', { name, from }))
        return
      }
      await openArrived(ports, arrived)
      desk.showNotice(t('shareNotices.importedOpened', { name, from }))
    },
    // A drop is an explicit "show me this", whatever is on screen.
    async receiveDroppedDiff(path): Promise<void> {
      const arrived = arrivedOr(ports, await vault.importSharedFrom(path))
      if (!arrived) return
      await openArrived(ports, arrived)
      desk.showNotice(t('shareNotices.importedDropped', { name: arrived.name, from: arrived.from }))
    }
  }
}
