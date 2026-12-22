import { type Route, route } from '../../../../Shared/Ipc/route'
import { err } from '../../../../Shared/Kernel/err'
import { ok } from '../../../../Shared/Kernel/ok'
import type { Runtime } from '../../Application/Runtime'
import type { SharingService } from '../../Application/SharingService'
import { declineOfferChannel } from '../../Contract/DeclineOfferChannel'
import { openOfferChannel } from '../../Contract/OpenOfferChannel'
import { sendToPeersChannel } from '../../Contract/SendToPeersChannel'
import { sharingStateChannel } from '../../Contract/SharingStateChannel'
import { silenceSharingChannel } from '../../Contract/SilenceSharingChannel'
import { stopSharingWithChannel } from '../../Contract/StopSharingWithChannel'
import { updateSharingChannel } from '../../Contract/UpdateSharingChannel'
import { waitingOffersChannel } from '../../Contract/WaitingOffersChannel'
import { pairingRoutes } from '../Pairing/pairingRoutes'

export interface RouteDeps {
  readonly sharing: SharingService<Runtime>
  readonly clipboardText: () => Promise<string>
  readonly tellWindows: (channel: 'lan:itemsChanged', told: null) => void
}

const FINGERPRINT = /^[0-9a-f]{32}$/

function offerRoutes({ sharing, tellWindows }: RouteDeps): Route[] {
  return [
    route(
      sendToPeersChannel,
      (request) => sharing.current()?.offers.send(request) ?? err('bad-request')
    ),
    route(waitingOffersChannel, async () => ok((await sharing.current()?.offers.waiting()) ?? [])),
    route(openOfferChannel, async ({ id }) => {
      const opened = await sharing.current()?.offers.open(id)
      if (!opened?.ok) return err('gone')
      return ok({ ...opened.value, entry: { ...opened.value.entry } })
    }),
    route(declineOfferChannel, ({ id }) => {
      sharing.current()?.offers.decline(id)
      tellWindows('lan:itemsChanged', null)
      return ok(null)
    }),
    route(stopSharingWithChannel, ({ fingerprint }) => {
      const runtime = sharing.current()
      if (!runtime || !FINGERPRINT.test(fingerprint)) return err('unknown-recipient')
      return runtime.revoke.stopSharing(fingerprint)
    })
  ]
}

export function lanRoutes(deps: RouteDeps): Route[] {
  const { sharing, clipboardText } = deps
  return [
    route(sharingStateChannel, async () => ok(await sharing.state())),
    route(updateSharingChannel, async (patch) => ok(await sharing.update(patch))),
    route(silenceSharingChannel, async ({ choice }) => ok(await sharing.silence(choice))),
    ...pairingRoutes(() => sharing.current(), clipboardText),
    ...offerRoutes(deps)
  ]
}
