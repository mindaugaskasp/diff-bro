// The one file that knows where the Mail module's main-process code lives. The
// suites beside it are frozen through the conversion; only these bindings move.
import { vi } from 'vitest'

type Handler = (event: unknown, request: unknown) => Promise<unknown>

export interface Confirm {
  readonly message: string
  readonly detail: string
  readonly buttons: readonly string[]
  // The window the box is attached to: the sender's, never a free-floating one.
  readonly parent: unknown
}

interface Desk {
  // What the trust store answers for the recipients asked for.
  resolved: unknown
  // What sealing and writing the file answers.
  sealed: unknown
  hasIdentity: boolean
  willConfirm: boolean
  hasMailApp: boolean
  canCopy: boolean
  // Where the public key is staged, or the code staging refuses with.
  staged: { readonly path: string } | { readonly code: string }
}

const world = vi.hoisted(() => {
  const handlers = new Map<string, (event: unknown, request: unknown) => Promise<unknown>>()
  const desk: Partial<Desk> = {}
  const opened: string[] = []
  const revealed: string[] = []
  const copies: string[] = []
  const stagedNames: string[] = []
  const stagedTexts: string[] = []
  const confirms: unknown[] = []
  const sealRequests: unknown[] = []
  const addressRequests: unknown[] = []
  const keyLabels: unknown[] = []
  return {
    handlers,
    desk,
    opened,
    revealed,
    copies,
    stagedNames,
    stagedTexts,
    confirms,
    sealRequests,
    addressRequests,
    keyLabels
  }
})

const SENDER_WINDOW = { id: 'sender-window' }

// Electron, under its own names.
vi.mock('electron', () => ({
  app: { ['getLocale']: (): string => 'en', on: (): void => undefined },
  ipcMain: {
    handle: (name: string, handler: Handler): void => {
      world.handlers.set(name, handler)
    }
  },
  BrowserWindow: { fromWebContents: (): unknown => SENDER_WINDOW },
  dialog: {
    showMessageBox: (parent: unknown, options: Record<string, unknown>): Promise<unknown> => {
      world.confirms.push({ ...options, parent })
      return Promise.resolve({ response: world.desk.willConfirm === true ? 0 : 1 })
    }
  },
  shell: {
    openExternal: (url: string): Promise<void> => {
      if (world.desk.hasMailApp !== true) return Promise.reject(new Error('no handler'))
      world.opened.push(url)
      return Promise.resolve()
    },
    showItemInFolder: (path: string): void => {
      world.revealed.push(path)
    }
  }
}))

vi.mock('../../../src/main/trustedKeys', () => ({
  addressesFor: (fingerprints: unknown): Promise<unknown> => {
    world.addressRequests.push(fingerprints)
    return Promise.resolve(world.desk.resolved)
  }
}))

vi.mock('../../../src/main/shareExport', () => ({
  sealAndWrite: (request: unknown): Promise<unknown> => {
    world.sealRequests.push(request)
    return Promise.resolve(world.desk.sealed)
  }
}))

vi.mock('../../../src/main/sealing', () => ({
  encodePublicKey: (pub: { fingerprint: string }): string => `KEYFILE ${pub.fingerprint}`
}))

vi.mock('../../../src/main/share', async () => {
  const legacyCore = await import('../../../src/main/shareCore.js')
  const identity = (): Promise<unknown> =>
    world.desk.hasIdentity === true
      ? Promise.resolve({ priv: {}, pub: { fingerprint: 'me' } })
      : Promise.reject(new legacyCore.IdentityUnavailable())
  return {
    ['getIdentity']: identity,
    pubWithLabel: async (label: unknown): Promise<unknown> => {
      world.keyLabels.push(label)
      await identity()
      return { sign: 'SIGN', box: 'BOX', label: label ?? 'Ana laptop', fingerprint: 'fp1234abcd' }
    },
    keyFileBasename: (label: string): string => `${label || 'diffbro-public-key'}.diffbrokey`
  }
})

const legacyMail = await import('../../../src/main/mail.js')

// The entry file of everything the mail hand-off runs: nothing in its import
// graph may open a socket (hard rule 1).
export const MAIL_ENTRY = 'src/main/mail.js'

// The same object the fakes above read, filled by resetDesk before each case.
export const desk = world.desk as Desk

export const SEALED_PATH = '/out/3f9c1ab27de40852.diffbro'
export const senderWindow: unknown = SENDER_WINDOW

// A desk on which every step succeeds; a case changes what it is about.
export function resetDesk(): void {
  Object.assign(desk, {
    resolved: { ok: true, to: [{ label: 'Ana', email: 'ana@example.com' }] },
    sealed: { ok: true, path: SEALED_PATH },
    hasIdentity: true,
    willConfirm: true,
    hasMailApp: true,
    canCopy: true,
    staged: { path: '/stage/c-1/Ana laptop.diffbrokey' }
  })
  for (const record of [
    world.opened,
    world.revealed,
    world.copies,
    world.stagedNames,
    world.stagedTexts,
    world.confirms,
    world.sealRequests,
    world.addressRequests,
    world.keyLabels
  ]) {
    record.length = 0
  }
  legacyMail.lendClipboard({
    stageFile: (name: string, bytes: Uint8Array) => {
      world.stagedNames.push(name)
      world.stagedTexts.push(Buffer.from(bytes).toString('utf8'))
      return Promise.resolve(
        'path' in desk.staged
          ? { ok: true, value: desk.staged.path }
          : { ok: false, error: desk.staged.code }
      )
    },
    copyPath: (path: string) => {
      world.copies.push(path)
      return Promise.resolve(
        desk.canCopy ? { ok: true, value: null } : { ok: false, error: 'unsupported' }
      )
    }
  })
  legacyMail.registerMailIpc()
}

export const records = {
  openedUrls: (): readonly string[] => world.opened,
  revealedPaths: (): readonly string[] => world.revealed,
  copies: (): readonly string[] => world.copies,
  stagedNames: (): readonly string[] => world.stagedNames,
  stagedTexts: (): readonly string[] => world.stagedTexts,
  confirms: (): readonly Confirm[] => world.confirms as Confirm[],
  // The recipients each seal was asked for.
  sealedFor: (): readonly unknown[] =>
    world.sealRequests.map((request) => (request as { recipientFps: unknown }).recipientFps),
  sealedEntries: (): readonly unknown[] =>
    world.sealRequests.map((request) => (request as { entry: unknown }).entry),
  addressedFor: (): readonly unknown[] => world.addressRequests,
  keyLabels: (): readonly unknown[] => world.keyLabels
}

export type Outcome =
  | {
      readonly kind: 'opened'
      readonly path: string
      readonly name: string
      readonly isCopied: boolean
      readonly to: string
    }
  | { readonly kind: 'cancelled'; readonly path?: string }
  | {
      readonly kind: 'refused'
      readonly code: string
      readonly path?: string
      readonly name?: string
      readonly isCopied?: boolean
      readonly who?: readonly string[]
    }

type Fields = Readonly<Record<string, unknown>>

const optional = (fields: Fields, renames: Readonly<Record<string, string>>): Fields =>
  Object.fromEntries(
    Object.entries(renames).flatMap(([from, renamed]) =>
      fields[from] === undefined ? [] : [[renamed, fields[from]]]
    )
  )

function outcomeOf(answer: unknown): Outcome {
  const fields = (answer ?? {}) as Fields
  if (fields['ok'] === true) {
    return {
      kind: 'opened',
      path: String(fields['path']),
      name: String(fields['name']),
      isCopied: fields['copied'] === true,
      to: String(fields['to'])
    }
  }
  if (fields['canceled'] === true) {
    return { kind: 'cancelled', ...optional(fields, { path: 'path' }) }
  }
  return {
    kind: 'refused',
    code: String(fields['error']),
    ...optional(fields, { path: 'path', name: 'name', copied: 'isCopied', who: 'who' })
  }
}

async function invoke(name: string, request: unknown): Promise<Outcome> {
  const handler = world.handlers.get(name)
  if (!handler) throw new Error(`no handler for ${name}`)
  return outcomeOf(await handler({ sender: { id: 'sender' } }, request))
}

export interface HandoffRequest {
  readonly entry?: unknown
  readonly recipientFps?: unknown
  readonly subjectTemplate?: unknown
  readonly note?: unknown
  readonly reveal?: unknown
}

const ENTRY = { name: 'config-v1 ↔ config-v2', expiresAt: Date.UTC(2026, 7, 5) }

// Seals a diff for trusted recipients and hands it to the mail client.
export function handoff(request: HandoffRequest = {}): Promise<Outcome> {
  return invoke('mail:handoff', { entry: ENTRY, recipientFps: ['fp-ana'], ...request })
}

// Stages this machine's public key and opens an unaddressed draft for it.
export function keyHandoff(request: { label?: unknown; reveal?: unknown } = {}): Promise<Outcome> {
  return invoke('mail:keyHandoff', request)
}

// ── addresses and the mailto: URL ────────────────────────────────────────────

const legacyAddress = await import('../../../src/main/mailAddress.js')
const legacyMailto = await import('../../../src/main/mailto.js')
const legacyPolicy = await import('../../../src/main/linkPolicy.js')

function ask(subject: unknown, ...given: readonly unknown[]): unknown {
  return (subject as (...passed: readonly unknown[]) => unknown)(...given)
}

export function isValidEmail(raw: unknown): boolean {
  return ask(legacyAddress.isValidEmail, raw) as boolean
}

export function normalizeEmail(raw: unknown): string {
  return ask(legacyAddress.normalizeEmail, raw) as string
}

export function headerText(raw: unknown, max?: number): string {
  return ask(legacyAddress.headerText, raw, max) as string
}

export function bodyText(raw: unknown, max?: number): string {
  return ask(legacyAddress.bodyText, raw, max) as string
}

export interface Message {
  readonly to?: unknown
  readonly subject?: unknown
  readonly body?: unknown
  // The key hand-off's opt-in: its draft is addressed by the user.
  readonly isUnaddressedAllowed?: boolean
}

export type Built =
  | { readonly kind: 'built'; readonly url: string }
  | { readonly kind: 'refused'; readonly code: string }

export function buildMailto(message?: Message): Built {
  const legacyMessage = message && {
    to: message.to,
    subject: message.subject,
    body: message.body,
    allowEmptyTo: message.isUnaddressedAllowed === true
  }
  const answer = ask(legacyMailto.buildMailto, legacyMessage) as Fields
  return answer['ok'] === true
    ? { kind: 'built', url: String(answer['url']) }
    : { kind: 'refused', code: String(answer['error']) }
}

export function keyMessage(
  label: unknown,
  fingerprint: unknown
): { subject: string; body: string } {
  return ask(legacyMailto.keyMessage, { label, fingerprint }) as { subject: string; body: string }
}

export function fillTemplate(parts: {
  readonly template?: unknown
  readonly name?: unknown
  readonly expires?: unknown
}): string {
  return ask(legacyMailto.fillTemplate, parts) as string
}

export const MAX_MAILTO_LENGTH: number = legacyMailto.MAX_MAILTO_LENGTH

// The policy every URL is checked against on its way to the OS. It is the App
// shell's and is not converted here.
export function isSafeMailtoUrl(url: unknown, isUnaddressedAllowed = false): boolean {
  return ask(legacyPolicy.isSafeMailtoUrl, url, {
    allowEmptyAddressee: isUnaddressedAllowed
  }) as boolean
}
