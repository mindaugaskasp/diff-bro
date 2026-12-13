import { type Route, route } from '../../../../Shared/Ipc/route'
import { ok } from '../../../../Shared/Kernel/ok'
import { peekClipboardKeyChannel } from '../../Contract/PeekClipboardKeyChannel'
import { pickKeyFileChannel } from '../../Contract/PickKeyFileChannel'
import { readKeyFileChannel } from '../../Contract/ReadKeyFileChannel'
import { removeTrustedChannel } from '../../Contract/RemoveTrustedChannel'
import { renameTrustedChannel } from '../../Contract/RenameTrustedChannel'
import { trustedEmailChannel } from '../../Contract/TrustedEmailChannel'
import { trustedKeysChannel } from '../../Contract/TrustedKeysChannel'
import { trustKeyChannel } from '../../Contract/TrustKeyChannel'
import type { ServiceSet } from '../Wiring/ServiceSet'

// A key is offered by three ways in and stored by one: after it is named.
export function trustRoutes({ offers, trust, addresses }: ServiceSet): Route[] {
  return [
    route(pickKeyFileChannel, () => offers.pickedKey()),
    route(readKeyFileChannel, ({ path }) => offers.droppedKey(path)),
    route(peekClipboardKeyChannel, () => offers.clipboardKey()),
    route(trustKeyChannel, ({ key, label }) => offers.trust(key, label)),
    route(trustedKeysChannel, async () => ok(await trust.rows())),
    route(renameTrustedChannel, ({ fingerprint, label }) => trust.rename(fingerprint, label)),
    route(trustedEmailChannel, ({ fingerprint, email }) => addresses.keepEmail(fingerprint, email)),
    route(removeTrustedChannel, ({ fingerprint }) => trust.remove(fingerprint))
  ]
}
