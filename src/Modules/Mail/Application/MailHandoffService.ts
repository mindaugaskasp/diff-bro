import { err } from '../../../Shared/Kernel/err'
import { ok } from '../../../Shared/Kernel/ok'
import type { Result } from '../../../Shared/Kernel/Result'
import { DEFAULT_SUBJECT } from '../Domain/defaultSubject'
import { fileNameOf } from '../../../Shared/Kernel/fileNameOf'
import { fillTemplate } from '../Domain/fillTemplate'
import { type KeyMessage, keyMessage } from '../Domain/keyMessage'
import { type MailtoError, buildMailto } from './buildMailto'
import type { Handoff, HandoffRefusal } from './Handoff'
import type { Addressee, HandoffPorts } from './Ports/HandoffPorts'

export interface DiffHandoff {
  readonly entry: Readonly<Record<string, unknown>>
  readonly recipientFps: readonly string[]
  readonly subjectTemplate?: string | undefined
  readonly note?: string | undefined
  readonly shouldReveal?: boolean | undefined
}

export interface KeyHandoff {
  readonly label?: string | undefined
  readonly shouldReveal?: boolean | undefined
}

interface Draft {
  readonly path: string
  readonly url: string
  readonly shouldReveal: boolean
  readonly addressees: readonly Addressee[]
}

interface StagedKey {
  readonly path: string
  readonly message: KeyMessage
}

type Outcome = Result<Handoff, HandoffRefusal>
type Question = Parameters<HandoffPorts['isConfirmed']>[1]

interface QuestionKeys {
  readonly message: string
  readonly detail: string
}

// Catalogue keys of the two confirm boxes.
const DIFF_QUESTION: QuestionKeys = {
  message: 'dialog.mail.message',
  detail: 'dialog.mail.detail'
}
const KEY_QUESTION: QuestionKeys = {
  message: 'dialog.keyMail.message',
  detail: 'dialog.keyMail.detail'
}

const URL_REFUSALS: Readonly<Record<MailtoError, string>> = {
  'bad-address': 'bad-address',
  'too-long': 'note-too-long'
}

function subjectOf(request: DiffHandoff): string {
  const { name, expiresAt } = request.entry
  return fillTemplate({
    template:
      request.subjectTemplate === undefined || request.subjectTemplate === ''
        ? DEFAULT_SUBJECT
        : request.subjectTemplate,
    name: typeof name === 'string' ? name : '',
    expires:
      typeof expiresAt === 'number' && expiresAt !== 0 ? new Date(expiresAt).toLocaleString() : ''
  })
}

// The mail hand-off. Nothing here sends: it seals the diff, opens the user's
// own mail client on an addressed message, puts the sealed file on the
// clipboard and reveals it as the fallback. One call does the whole sequence,
// so the sealed path never round-trips through the renderer.
export class MailHandoffService {
  public constructor(private readonly ports: HandoffPorts) {}

  public async handOffDiff(request: DiffHandoff, caller: unknown): Promise<Outcome> {
    const resolved = await this.ports.addressesFor(request.recipientFps)
    if (!resolved.ok) return resolved
    const sealed = await this.ports.sealAndWrite(request.entry, request.recipientFps)
    if (sealed.kind === 'cancelled') return ok({ kind: 'cancelled' })
    if (sealed.kind === 'refused') return err({ code: sealed.code })
    return this.addressAndDeliver(
      request,
      { path: sealed.path, addressees: resolved.value },
      caller
    )
  }

  // The same walk with an unaddressed draft: the key goes to someone not yet in
  // the trust store, so the user addresses it, and the staged file is the key.
  public async handOffKey(request: KeyHandoff, caller: unknown): Promise<Outcome> {
    const staged = await this.stageKey(request.label ?? null)
    if (!staged.ok) return staged
    const { path, message } = staged.value
    const built = buildMailto({ ...message, to: [], isUnaddressedAllowed: true })
    if (!built.ok || !this.ports.isSafeMailtoUrl(built.value, true)) {
      return err({ code: 'bad-address', path })
    }
    const question = this.question(KEY_QUESTION, { file: fileNameOf(path) })
    if (!(await this.ports.isConfirmed(caller, question))) return ok({ kind: 'cancelled', path })
    const shouldReveal = request.shouldReveal !== false
    return this.deliver({ path, url: built.value, shouldReveal, addressees: [] })
  }

  private async stageKey(label: string | null): Promise<Result<StagedKey, HandoffRefusal>> {
    const key = await this.ports.publicKeyFile(label)
    if (!key.ok) return err({ code: key.error })
    const staged = await this.ports.stageFile(key.value.name, key.value.bytes)
    if (!staged.ok) return err({ code: staged.error })
    return ok({
      path: staged.value,
      message: keyMessage(key.value.label, key.value.fingerprint)
    })
  }

  // The URL is built here from validated parts and checked again on its way
  // out: what the OS is handed is what the policy passed, never a near-miss.
  private async addressAndDeliver(
    request: DiffHandoff,
    sealed: { readonly path: string; readonly addressees: readonly Addressee[] },
    caller: unknown
  ): Promise<Outcome> {
    const { path, addressees } = sealed
    const emails = addressees.map((addressee) => addressee.email)
    const built = buildMailto({
      to: emails,
      subject: subjectOf(request),
      body: request.note
    })
    if (!built.ok) return err({ code: URL_REFUSALS[built.error], path })
    if (!this.ports.isSafeMailtoUrl(built.value, false)) return err({ code: 'bad-address', path })
    const question = this.question(DIFF_QUESTION, { to: emails.join(', '), file: fileNameOf(path) })
    if (!(await this.ports.isConfirmed(caller, question))) return ok({ kind: 'cancelled', path })
    const shouldReveal = request.shouldReveal !== false
    return this.deliver({ path, url: built.value, shouldReveal, addressees })
  }

  private question(keys: QuestionKeys, named: Readonly<Record<string, string>>): Question {
    return {
      message: this.ports.translate(keys.message),
      detail: this.ports.translate(keys.detail, named),
      confirmLabel: this.ports.translate('dialog.mail.openMailApp'),
      cancelLabel: this.ports.translate('common.cancel')
    }
  }

  // The copy is the fallback: when it fails, only the fallback is lost. A
  // machine with no mailto: handler rejects the open; the file is already
  // written, so that is reported and the file revealed, never thrown.
  private async deliver(draft: Draft): Promise<Outcome> {
    const { path } = draft
    const isCopied = (await this.ports.copyPath(path)).ok
    const name = fileNameOf(path)
    const reveal = (): void => {
      if (draft.shouldReveal) this.ports.revealFile(path)
    }
    try {
      await this.ports.openExternal(draft.url)
    } catch {
      reveal()
      return err({ code: 'no-mail-app', path, name, isCopied })
    }
    reveal()
    const labels = draft.addressees.map((addressee) => addressee.label).join(', ')
    return ok({ kind: 'opened', path, name, isCopied, to: labels })
  }
}
