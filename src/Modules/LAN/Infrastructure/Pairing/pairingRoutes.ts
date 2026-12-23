import { type Route, route } from '../../../../Shared/Ipc/route'
import { err } from '../../../../Shared/Kernel/err'
import { ok } from '../../../../Shared/Kernel/ok'
import type { Runtime } from '../../Application/Runtime'
import { addPeerChannel } from '../../Contract/AddPeerChannel'
import { cancelPairingChannel } from '../../Contract/CancelPairingChannel'
import { confirmPairingChannel } from '../../Contract/ConfirmPairingChannel'
import { pastePairingCodeChannel } from '../../Contract/PastePairingCodeChannel'
import { submitPairingCodeChannel } from '../../Contract/SubmitPairingCodeChannel'
import { normalizeCode } from '../../Domain/Pairing/normalizeCode'

const FINGERPRINT = /^[0-9a-f]{32}$/

// Someone is added under the name they were listed by, or their fingerprint.
function listedName({ session }: Runtime, fingerprint: string): string {
  return session.peers().find((peer) => peer.fp === fingerprint)?.name ?? fingerprint
}

export function pairingRoutes(
  current: () => Runtime | null,
  clipboardText: () => Promise<string>
): Route[] {
  return [
    route(addPeerChannel, ({ fingerprint }) => {
      const runtime = current()
      if (!runtime || !FINGERPRINT.test(fingerprint)) return err('not-reachable')
      return runtime.pairing.add(fingerprint, listedName(runtime, fingerprint))
    }),
    route(
      submitPairingCodeChannel,
      ({ id, code }) => current()?.pairing.submitCode(id, code) ?? err('no-request')
    ),
    route(cancelPairingChannel, ({ id }) => current()?.pairing.cancel(id) ?? err('no-request')),
    route(confirmPairingChannel, ({ id, isAccepted }) => {
      return current()?.pairing.confirm(id, isAccepted === true) ?? err('no-request')
    }),
    route(pastePairingCodeChannel, async () => {
      const code = normalizeCode(await clipboardText())
      return code === null ? err('no-code') : ok({ code })
    })
  ]
}
