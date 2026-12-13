import { ttlRefusal } from '../Domain/Expiry/ttlRefusal'
import type { KeptIdentity } from '../Domain/Identity/KeptIdentity'
import type { TrustedKey } from '../Domain/Trust/TrustedKey'
import type { Desktop } from './Ports/Desktop'
import type { OpenedDiff, Sealing } from './Ports/Sealing'
import type { ShareFiles } from './Ports/ShareFiles'
import type { RotationService } from './RotationService'
import type { TrustStoreService } from './TrustStoreService'

export interface SharePorts {
  readonly rotation: RotationService
  readonly trust: TrustStoreService
  readonly sealing: Sealing
  readonly files: ShareFiles
  readonly desktop: Desktop
  readonly translate: (key: string) => string
}

export interface Sealable {
  readonly entry: unknown
  readonly fingerprints: unknown
  // Passed in, not loaded here: whoever calls has already answered for it.
  readonly identity: KeptIdentity
}

// Where the sealed file went and who it is for; that the dialog was closed;
// or why nothing was sealed.
export type Written =
  | { readonly ok: true; readonly path: string; readonly recipients: TrustedKey[] }
  | { readonly ok?: never; readonly ['canceled']: true }
  | { readonly ok?: never; readonly ['canceled']?: never; readonly error: string }

const wantedKeys = (given: unknown): unknown[] =>
  Array.from(new Set(Array.isArray(given) ? given : [given]))

const titleFor = (count: number): string =>
  count > 1
    ? `Share diff (sealed for ${String(count)} recipients)`
    : 'Share diff (sealed for one recipient)'

// Sealing a diff for trusted keys and writing it where the person chooses,
// and opening one that arrived. The sealed path stays in main.
export class DiffShareService {
  public constructor(private readonly ports: SharePorts) {}

  public async sealAndWrite({ entry, fingerprints, identity }: Sealable): Promise<Written> {
    const recipients = await this.recipientsFor(fingerprints)
    if (recipients === null) return { error: 'unknown-recipient' }
    // The lifetime is held at signing too: never sign what an opener refuses.
    const refusal = ttlRefusal(entry)
    if (refusal) return { error: refusal }
    const signer = { priv: identity.priv, fingerprint: identity.pub.fingerprint }
    const file = this.ports.sealing.sealEntry(entry, signer, recipients)
    const path = await this.written(file, recipients.length)
    return path === null ? { ['canceled']: true } : { ok: true, path, recipients }
  }

  public async pickedDiff(): Promise<OpenedDiff | null> {
    const { desktop, translate } = this.ports
    const filterName = translate('fileFilter.sharedDiff')
    const kind = { title: translate('dialog.importSharedDiff'), filterName, extension: 'diffbro' }
    const path = await desktop.pickFile(kind)
    return path === null ? null : this.openedAt(path)
  }

  // An invented path is refused as it is everywhere else.
  public async droppedDiff(path: unknown): Promise<OpenedDiff> {
    const isReadable = typeof path === 'string' && this.ports.desktop.canRead(path)
    return isReadable ? this.openedAt(path) : { error: 'not-permitted' }
  }

  private async recipientsFor(fingerprints: unknown): Promise<TrustedKey[] | null> {
    const trusted = await this.ports.trust.trustedKeys()
    const wanted = wantedKeys(fingerprints)
    const found = wanted.map((wantedKey) => trusted.find((key) => key['fingerprint'] === wantedKey))
    const known = found.filter((key) => key !== undefined)
    return wanted.length > 0 && known.length === wanted.length ? known : null
  }

  // The name is forced to a hash of the ciphertext; only the folder is chosen.
  private async written(file: object, count: number): Promise<string | null> {
    const { sealing, desktop, files, translate } = this.ports
    const defaultName = sealing.shareFilename(file)
    const filterName = translate('fileFilter.sharedDiff')
    const kind = { title: titleFor(count), filterName, extension: 'diffbro', defaultName }
    const picked = await desktop.saveFile(kind)
    if (picked === null) return null
    return files.keepBeside(picked, defaultName, JSON.stringify(file, null, 2))
  }

  // A sealed file must keep its hashed name: a renamed one is refused before
  // any crypto runs on it.
  private async openedAt(path: string): Promise<OpenedDiff> {
    const { files, sealing, rotation, trust } = this.ports
    const file = await files.jsonAt(path)
    if (file === undefined) return { error: 'not-a-share-file' }
    const hasContent = Boolean(Reflect.get(Object(file), 'ciphertext'))
    if (hasContent && files.nameOf(path) !== sealing.shareFilename(file)) {
      return { error: 'renamed' }
    }
    return sealing.openSealedWith(
      file,
      await rotation.openingIdentities(),
      await trust.trustedKeys()
    )
  }
}
