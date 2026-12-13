import type { KeptIdentity } from '../Domain/Identity/KeptIdentity'
import type { IdentityStoreService } from './IdentityStoreService'
import type { IdentityCrypto } from './Ports/IdentityCrypto'
import type { IdentityFiles } from './Ports/IdentityFiles'

export interface RotationPorts {
  readonly store: IdentityStoreService
  readonly crypto: Pick<IdentityCrypto, 'newKeys' | 'signRotation'>
  readonly files: Pick<IdentityFiles, 'removeRetired'>
}

const bare = ({ priv, pub }: KeptIdentity): KeptIdentity => ({ priv, pub })

// Replacing this machine's identity. The old one is kept to open with: a diff
// sealed to it before it was replaced is still addressed to a key held here.
// A leaked key stops signing in your name once peers hold the new one; it
// cannot make what was already sent unreadable.
export class RotationService {
  public constructor(private readonly ports: RotationPorts) {}

  // Every identity this machine can open with: the current one first. None of
  // the others is ever used to sign or seal.
  public async openingIdentities(): Promise<KeptIdentity[]> {
    const { store } = this.ports
    return [await store.identity(), ...(await store.retiredKeys())]
  }

  public async rotate(): Promise<{ fingerprint: string; retired: number }> {
    const { store, crypto } = this.ports
    const previous = await store.identity()
    const next = crypto.newKeys()
    const halves = { oldPriv: previous.priv, oldFp: previous.pub.fingerprint }
    const rotation = crypto.signRotation({
      ...halves,
      newPriv: next.priv,
      newFp: next.pub.fingerprint
    })
    const retired = [bare(previous), ...(await store.retiredKeys())]
    await store.keepRetired(retired)
    await store.keep({ priv: next.priv, pub: { ...next.pub, rotation } })
    return { fingerprint: next.pub.fingerprint, retired: retired.length }
  }

  // Separate and deliberate: right when a key leaked, and it gives up every
  // unopened diff addressed to those keys for good.
  public async destroyRetired(): Promise<number> {
    const count = (await this.ports.store.retiredKeys()).length
    await this.ports.files.removeRetired()
    return count
  }

  // An identity from a backup takes the place of the one in use, which is
  // kept to open with exactly as a rotation keeps it.
  public async adopt(identity: KeptIdentity): Promise<void> {
    await this.retireCurrent(identity.pub.fingerprint)
    await this.ports.store.keep(identity)
  }

  private async retireCurrent(incoming: string): Promise<void> {
    const { store } = this.ports
    const previous = await store.identity().catch(() => null)
    if (previous === null || previous.pub.fingerprint === incoming) return
    await store.keepRetired([bare(previous), ...(await store.retiredKeys())])
  }
}
