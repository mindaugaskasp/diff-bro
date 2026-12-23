import type { Result } from '../../../Shared/Kernel/Result'
import { err } from '../../../Shared/Kernel/err'
import { isPassphraseTooShort } from '../../../Shared/Kernel/isPassphraseTooShort'
import { ok } from '../../../Shared/Kernel/ok'
import { MAX_SNIPPET_FILE_BYTES } from '../Domain/SnippetFile/maxSnippetFileBytes'
import { SNIPPET_FILE_EXTENSION } from '../Domain/SnippetFile/snippetFileExtension'
import { snippetFileName } from '../Domain/SnippetFile/snippetFileName'
import type { FileKind } from './Ports/SnippetDesk'
import type { ExportAsked } from './ExportAsked'
import type { Imported } from './Imported'
import type { SnippetFilePorts } from './SnippetFilePorts'

const isPassphrase = (given: unknown): given is string => typeof given === 'string' && given !== ''
// Held on the sealing side only: a file sealed under a shorter one still opens.
const isSealingPassphrase = (given: unknown): given is string =>
  isPassphrase(given) && !isPassphraseTooShort(given)
const isBundle = (given: unknown): given is object => typeof given === 'object' && given !== null

// Snippets as a file under a passphrase: sealed into one the person names,
// and opened from one they pick. A window says a bundle and a passphrase,
// never a path.
export class SnippetFileService {
  public constructor(private readonly ports: SnippetFilePorts) {}

  public async exportBundle(asked: ExportAsked): Promise<Result<{ path: string }, string>> {
    const { desk, files, sealing } = this.ports
    const { bundle, passphrase } = asked
    if (!isSealingPassphrase(passphrase) || !isBundle(bundle)) return err('bad-request')
    if (!(await sealing.isSignerReady())) return err('identity-unavailable')
    const defaultName = snippetFileName(asked.defaultName)
    const path = await desk.saveFile({ ...this.kind('dialog.exportSnippets'), defaultName })
    if (path === null) return err('cancelled')
    const sealed = await sealing.seal(bundle, passphrase)
    await files.keepText(path, JSON.stringify(sealed, null, 2))
    return ok({ path })
  }

  // Gated by the passphrase alone: the signer is reported, not required.
  public async importBundle(passphrase: unknown): Promise<Result<Imported, string>> {
    if (!isPassphrase(passphrase)) return err('wrong-passphrase')
    const path = await this.ports.desk.pickFile(this.kind('dialog.importSnippets'))
    if (path === null) return err('cancelled')
    const parsed = await this.parsedAt(path)
    if (parsed === null) return err('not-a-snippet-file')
    const opened = await this.ports.sealing.open(parsed.file, passphrase)
    if ('error' in opened) return err(opened.error)
    return ok({ bundle: opened.bundle, signer: opened.signer })
  }

  private kind(titleKey: string): FileKind {
    const { translate } = this.ports
    return {
      title: translate(titleKey),
      filterName: translate('fileFilter.snippets'),
      extension: SNIPPET_FILE_EXTENSION
    }
  }

  // The file's JSON, or null for one that is missing, too large or not JSON.
  private async parsedAt(path: string): Promise<{ file: unknown } | null> {
    const { files } = this.ports
    try {
      if ((await files.sizeOf(path)) > MAX_SNIPPET_FILE_BYTES) return null
      const file: unknown = JSON.parse(await files.textAt(path))
      return { file }
    } catch {
      return null
    }
  }
}
