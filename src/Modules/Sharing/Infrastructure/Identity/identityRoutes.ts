import { type Route, route } from '../../../../Shared/Ipc/route'
import { ok } from '../../../../Shared/Kernel/ok'
import type { IdentityStoreService } from '../../Application/IdentityStoreService'
import { copyKeyChannel } from '../../Contract/CopyKeyChannel'
import { destroyRetiredKeysChannel } from '../../Contract/DestroyRetiredKeysChannel'
import { exportKeyChannel } from '../../Contract/ExportKeyChannel'
import { ownFingerprintChannel } from '../../Contract/OwnFingerprintChannel'
import { ownKeyLabelChannel } from '../../Contract/OwnKeyLabelChannel'
import { retiredKeyCountChannel } from '../../Contract/RetiredKeyCountChannel'
import { rotateKeyChannel } from '../../Contract/RotateKeyChannel'
import { IdentityUnavailableError } from '../../Domain/Identity/IdentityUnavailableError'
import type { KeptIdentity } from '../../Domain/Identity/KeptIdentity'
import { normalizeKeyName } from '../../Domain/KeyName/normalizeKeyName'
import type { ServiceSet } from '../Wiring/ServiceSet'

// The public half, or null while the identity cannot be loaded: these two
// answer a window quietly, where the others say why.
async function publicHalf(store: IdentityStoreService): Promise<KeptIdentity['pub'] | null> {
  try {
    return (await store.identity()).pub
  } catch (fault) {
    if (fault instanceof IdentityUnavailableError) return null
    throw fault
  }
}

// The keypairs are made on first use: there is no step to generate them.
export function identityRoutes({ store, rotation, handout }: ServiceSet): Route[] {
  return [
    route(rotateKeyChannel, async () => ok(await rotation.rotate())),
    route(retiredKeyCountChannel, async () => ok((await store.retiredKeys()).length)),
    route(destroyRetiredKeysChannel, async () =>
      ok({ destroyed: await rotation.destroyRetired() })
    ),
    route(ownFingerprintChannel, async () => ok((await publicHalf(store))?.fingerprint ?? null)),
    route(ownKeyLabelChannel, async () => ok(normalizeKeyName((await publicHalf(store))?.label))),
    route(exportKeyChannel, ({ label }) => handout.exportKey(label)),
    route(copyKeyChannel, async ({ label }) => ok(await handout.copyKey(label)))
  ]
}
