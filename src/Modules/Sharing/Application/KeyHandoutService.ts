import type { Result } from '../../../Shared/Kernel/Result'
import { err } from '../../../Shared/Kernel/err'
import { ok } from '../../../Shared/Kernel/ok'
import { keyFileName } from '../Domain/PublicKey/keyFileName'
import type { IdentityStoreService } from './IdentityStoreService'
import { namedPublicKey } from './namedPublicKey'
import type { Desktop } from './Ports/Desktop'
import type { ShareFiles } from './Ports/ShareFiles'

export interface HandoutPorts {
  readonly identity: IdentityStoreService
  readonly desktop: Desktop
  readonly files: Pick<ShareFiles, 'keepText'>
  readonly encodeKey: (key: object) => string
  readonly translate: (key: string) => string
}

// This machine's public key, handed to a peer as a file or as text. The
// private half never leaves main.
export class KeyHandoutService {
  public constructor(private readonly ports: HandoutPorts) {}

  public async exportKey(
    label: unknown
  ): Promise<Result<{ path: string; fingerprint: string }, string>> {
    const { identity, desktop, files, encodeKey, translate } = this.ports
    const key = await namedPublicKey(identity, label)
    const path = await desktop.saveFile({
      title: translate('dialog.exportPublicKey'),
      filterName: translate('fileFilter.publicKey'),
      extension: 'diffbrokey',
      defaultName: keyFileName(key.label, key.fingerprint)
    })
    if (path === null) return err('cancelled')
    await files.keepText(path, encodeKey(key))
    return ok({ path, fingerprint: key.fingerprint })
  }

  // The same envelope as the file, on the clipboard.
  public async copyKey(label: unknown): Promise<{ fingerprint: string }> {
    const key = await namedPublicKey(this.ports.identity, label)
    this.ports.desktop.copyText(this.ports.encodeKey(key))
    return { fingerprint: key.fingerprint }
  }
}
