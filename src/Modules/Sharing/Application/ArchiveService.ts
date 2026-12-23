import type { Result } from '../../../Shared/Kernel/Result'
import { err } from '../../../Shared/Kernel/err'
import { isJsonWithin } from '../../../Shared/Kernel/isJsonWithin'
import { isPassphraseTooShort } from '../../../Shared/Kernel/isPassphraseTooShort'
import { MAX_REQUEST_TEXT_CHARS } from '../../../Shared/Kernel/maxRequestTextChars'
import { ok } from '../../../Shared/Kernel/ok'
import type { Desktop } from './Ports/Desktop'
import type { ArchivePorts } from './ArchivePorts'
import type { Restored } from './Restored'

type Fields = Readonly<Record<string, unknown>>

// What a window is handed to apply itself.
function restoredOf(parts: Fields, vault: unknown): Restored {
  const { snippets = null, settings = null, session } = parts
  return { snippets, settings, vault, session: typeof session === 'string' ? session : null }
}

const isPassphrase = (given: unknown): given is string =>
  typeof given === 'string' && !isPassphraseTooShort(given)
// The bundle is sealed in one piece, so it is measured before anything is asked.
const isSealable = (bundle: unknown): boolean => isJsonWithin(bundle, MAX_REQUEST_TEXT_CHARS)
const fieldsOf = (given: unknown): Fields =>
  typeof given === 'object' && given !== null ? { ...given } : {}

// The whole configuration under a passphrase. The private key leaves main
// only inside the sealed blob, which is why the identity and the trust store
// are read here and never taken from a window.
export class ArchiveService {
  public constructor(private readonly ports: ArchivePorts) {}

  public async backup(
    bundle: unknown,
    passphrase: unknown
  ): Promise<Result<{ path: string }, string>> {
    if (!isPassphrase(passphrase) || !isSealable(bundle)) return err('bad-request')
    const path = await this.ports.desktop.saveFile(this.fileKind('dialog.backupConfig'))
    if (path === null) return err('cancelled')
    await this.ports.files.keepText(path, await this.sealedBlob(bundle, passphrase))
    return ok({ path })
  }

  // The same seal as a zip at the path the terminal named.
  public async backupTo(
    bundle: unknown,
    passphrase: unknown
  ): Promise<Result<{ path: string }, string>> {
    if (!isPassphrase(passphrase) || !isSealable(bundle)) return err('bad-request')
    const zipped = this.ports.archive.zipArchive(await this.sealedBlob(bundle, passphrase))
    return zipped.ok ? ok({ path: zipped.value }) : zipped
  }

  public async restore(passphrase: unknown): Promise<Result<Restored, string>> {
    const path = await this.ports.desktop.pickFile(this.fileKind('dialog.restoreConfig'))
    if (path === null) return err('cancelled')
    const blob = await this.ports.files.textAt(path)
    if (blob === null) return err('not-a-config-file')
    const opened = await this.ports.archive.openConfig(blob, passphrase)
    return opened.ok ? this.appliedParts(opened.value) : opened
  }

  private fileKind(titleKey: string): Parameters<Desktop['saveFile']>[0] {
    const { translate } = this.ports
    const filterName = translate('fileFilter.configuration')
    const defaultName = 'diffbro-config-backup.diffbroconf'
    return { title: translate(titleKey), filterName, extension: 'diffbroconf', defaultName }
  }

  private async sealedBlob(bundle: unknown, passphrase: string): Promise<string> {
    const identity = await this.ports.identity.identity()
    const trusted = await this.ports.trust.trustedKeys()
    const { snippets = null, settings = null, vault = null, session = null } = fieldsOf(bundle)
    const whole = { identity, trusted, snippets, settings, vault, session }
    return this.ports.archive.sealConfig(whole, passphrase)
  }

  // A backup that decrypts is still vetted before any of it is written. The
  // vault bundle is capped here; the window seals each diff of it again.
  private async appliedParts(parts: Fields): Promise<Result<Restored, string>> {
    const { vetting, rotation, trust } = this.ports
    const vetted = vetting.vettedConfig(parts)
    if ('error' in vetted) return err(vetted.error)
    const identity = vetting.identityOf(vetted.identity)
    if (identity) await rotation.adopt(identity)
    if (vetted.trusted) await trust.replace(vetted.trusted)
    return ok(restoredOf(parts, vetted.vault))
  }
}
