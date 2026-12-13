// The one file that knows where the Mail module's main-process code lives. The
// suites beside it were frozen through the conversion; only these bindings moved.
import { mailPortsOf } from '../../../src/App/MainProcess/Mail/mailPortsOf'
import { composePreload } from '../../../src/App/WindowApi/composePreload'
import { legacyMailApi } from '../../../src/App/WindowApi/Mail/legacyMailApi'
import * as legacyPolicy from '../../../src/App/MainProcess/Mail/isSafeMailtoUrl'
import { guardedByIdentity } from '../../../src/Modules/Sharing/Application/guardedByIdentity'
import { IdentityUnavailableError } from '../../../src/Modules/Sharing/Domain/Identity/IdentityUnavailableError'
import { buildMailto as moduleBuildMailto } from '../../../src/Modules/Mail/Application/buildMailto'
import { bodyText as moduleBodyText } from '../../../src/Modules/Mail/Domain/bodyText'
import { fillTemplate as moduleFillTemplate } from '../../../src/Modules/Mail/Domain/fillTemplate'
import { headerText as moduleHeaderText } from '../../../src/Modules/Mail/Domain/headerText'
import { keyMessage as moduleKeyMessage } from '../../../src/Modules/Mail/Domain/keyMessage'
import { MAX_MAILTO_LENGTH as MODULE_MAX_LENGTH } from '../../../src/Modules/Mail/Domain/maxMailtoLength'
import {
  isValidEmail as moduleIsValidEmail,
  mailRoutes,
  normalizeEmail as moduleNormalizeEmail
} from '../../../src/Modules/Mail/index'
import { createTranslator } from '../../../src/Shared/I18n/createTranslator'
import { registerChannels } from '../../../src/Shared/Ipc/registerChannels'
import { idleLegacyMain } from '../../App/MainProcess/Legacy/idleLegacyMain'

type Handler = (event: unknown, request: unknown) => Promise<unknown>
type LegacyMail = ReturnType<typeof idleLegacyMain>['mail']
type Clipboard = Pick<Parameters<typeof mailRoutes>[0], 'stageFile' | 'copyPath'>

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

const world = {
  handlers: new Map<string, Handler>(),
  opened: [] as string[],
  revealed: [] as string[],
  copies: [] as string[],
  stagedNames: [] as string[],
  stagedTexts: [] as string[],
  confirms: [] as unknown[],
  sealRequests: [] as unknown[],
  addressRequests: [] as unknown[],
  keyLabels: [] as unknown[]
}

const SENDER_WINDOW = { id: 'sender-window' }

// The entry file of everything the mail hand-off runs: nothing in its import
// graph may open a socket (hard rule 1).
export const MAIL_ENTRY = 'src/Modules/Mail/index.ts'

export const desk: Desk = {
  resolved: null,
  sealed: null,
  hasIdentity: true,
  willConfirm: true,
  hasMailApp: true,
  canCopy: true,
  staged: { path: '/stage/c-1/Ana laptop.diffbrokey' }
}

function identity(): Promise<unknown> {
  return desk.hasIdentity
    ? Promise.resolve({ priv: {}, pub: { fingerprint: 'me' } })
    : Promise.reject(new IdentityUnavailableError())
}

// What src/main/mail.js lends, with Sharing and Electron faked behind it. The
// identity guard and the link policy are the real, still legacy, ones.
const lentMail: LegacyMail = {
  addressesFor: (fingerprints) => {
    world.addressRequests.push(fingerprints)
    return Promise.resolve(desk.resolved)
  },
  sealAndWrite: (request) => {
    world.sealRequests.push(request)
    return Promise.resolve(desk.sealed)
  },
  ['getIdentity']: identity,
  pubWithLabel: async (label) => {
    world.keyLabels.push(label)
    await identity()
    return { sign: 'SIGN', box: 'BOX', label: label ?? 'Ana laptop', fingerprint: 'fp1234abcd' }
  },
  keyFileBasename: (label) => `${label || 'diffbro-public-key'}.diffbrokey`,
  encodePublicKey: () => 'KEYFILE fp1234abcd',
  guardIdentity: (run) => {
    const guarded: () => Promise<unknown> = guardedByIdentity(run)
    return guarded
  },
  isSafeMailtoUrl: (url, options) => legacyPolicy.isSafeMailtoUrl(url, options),
  windowOf: () => SENDER_WINDOW,
  showMessageBox: (parent, options) => {
    world.confirms.push({ ...options, parent })
    return Promise.resolve({ response: desk.willConfirm ? 0 : 1 })
  },
  openExternal: (url) => {
    if (!desk.hasMailApp) return Promise.reject(new Error('no handler'))
    world.opened.push(url)
    return Promise.resolve()
  },
  showItemInFolder: (path): void => {
    world.revealed.push(path)
  }
}

// The Clipboard module's half of the hand-off, faked: the suites say where a key
// is staged and whether a copy lands.
const clipboard = {
  stageFile: (name: string, bytes: Uint8Array): ReturnType<Clipboard['stageFile']> => {
    world.stagedNames.push(name)
    world.stagedTexts.push(Buffer.from(bytes).toString('utf8'))
    return Promise.resolve(
      'path' in desk.staged
        ? { ok: true as const, value: desk.staged.path }
        : { ok: false as const, error: desk.staged.code }
    )
  },
  copyPath: (path: string): ReturnType<Clipboard['copyPath']> => {
    world.copies.push(path)
    return Promise.resolve(
      desk.canCopy
        ? { ok: true as const, value: null }
        : { ok: false as const, error: 'unsupported' }
    )
  }
}

const legacy = { ...idleLegacyMain(), translate: createTranslator('en'), mail: lentMail }

registerChannels(
  {
    listen: (name, listener): void => {
      world.handlers.set(name, listener)
    }
  },
  mailRoutes({ ...mailPortsOf(legacy), ...clipboard }),
  () => undefined
)

// The channels as the preload exposes them. The key hand-off still goes through
// the adapter the legacy renderer calls it by.
const channels = composePreload((name, request) => {
  const handler = world.handlers.get(name)
  if (!handler) throw new Error(`no handler for ${name}`)
  return handler({ sender: { id: 'sender' } }, request)
})
const api = legacyMailApi(channels)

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

export interface HandoffRequest {
  readonly entry?: unknown
  readonly recipientFps?: unknown
  readonly subjectTemplate?: unknown
  readonly note?: unknown
  readonly reveal?: unknown
}

const ENTRY = { name: 'config-v1 ↔ config-v2', expiresAt: Date.UTC(2026, 7, 5) }

type DiffRequest = Parameters<typeof channels.mailHandoff>[0]
type KeyRequest = Parameters<typeof api.emailKey>[0]

// The channel's own answer, read as the suites read a hand-off.
function outcomeOfAnswer(answer: Awaited<ReturnType<typeof channels.mailHandoff>>): Outcome {
  if (!answer.ok) {
    const { code, ...rest } = answer.error
    return outcomeOf({ error: code, ...rest, copied: rest.isCopied })
  }
  if (answer.value.kind === 'cancelled') return outcomeOf({ canceled: true, ...answer.value })
  return outcomeOf({ ok: true, ...answer.value, copied: answer.value.isCopied })
}

// Seals a diff for trusted recipients and hands it to the mail client.
export async function handoff(request: HandoffRequest = {}): Promise<Outcome> {
  const { reveal, ...rest } = request
  const whole = { entry: ENTRY, recipientFps: ['fp-ana'], ...rest, shouldReveal: reveal }
  return outcomeOfAnswer(await channels.mailHandoff(whole as DiffRequest))
}

// Stages this machine's public key and opens an unaddressed draft for it.
export async function keyHandoff(
  request: { label?: unknown; reveal?: unknown } = {}
): Promise<Outcome> {
  return outcomeOf(await api.emailKey(request as KeyRequest))
}

// ── addresses and the mailto: URL ────────────────────────────────────────────

// The module's functions take text; the suites also hand them what JavaScript
// callers once could.
function textOf(given: unknown): string {
  if (typeof given === 'string') return given
  return typeof given === 'number' ? String(given) : ''
}

export function isValidEmail(raw: unknown): boolean {
  return moduleIsValidEmail(raw)
}

export function normalizeEmail(raw: unknown): string {
  return moduleNormalizeEmail(raw)
}

export function headerText(raw: unknown, max?: number): string {
  return moduleHeaderText(textOf(raw), max)
}

export function bodyText(raw: unknown, max?: number): string {
  return moduleBodyText(textOf(raw), max)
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

const addressesOf = (given: unknown): string[] =>
  (Array.isArray(given) ? given : [given]).map(textOf)

export function buildMailto(message: Message = {}): Built {
  const built = moduleBuildMailto({
    to: addressesOf(message.to),
    subject: textOf(message.subject),
    body: textOf(message.body),
    isUnaddressedAllowed: message.isUnaddressedAllowed
  })
  return built.ok ? { kind: 'built', url: built.value } : { kind: 'refused', code: built.error }
}

export function keyMessage(
  label: unknown,
  fingerprint: unknown
): { subject: string; body: string } {
  return moduleKeyMessage(textOf(label), textOf(fingerprint))
}

export function fillTemplate(parts: {
  readonly template?: unknown
  readonly name?: unknown
  readonly expires?: unknown
}): string {
  return moduleFillTemplate({
    template: textOf(parts.template),
    name: textOf(parts.name),
    expires: textOf(parts.expires)
  })
}

export const MAX_MAILTO_LENGTH: number = MODULE_MAX_LENGTH

// The policy every URL is checked against on its way to the OS. It is the App
// shell's and is not converted here.
export function isSafeMailtoUrl(url: unknown, isUnaddressedAllowed = false): boolean {
  return legacyPolicy.isSafeMailtoUrl(url, { allowEmptyAddressee: isUnaddressedAllowed })
}
