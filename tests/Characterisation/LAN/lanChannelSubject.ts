// The one file that knows how sharing on the local network is served: its
// channels, what it sends every window, and what reaches it from the network.
// The suite beside it was frozen through the conversion; only these bindings moved.
//
// No socket is opened: the listener, the multicast socket and every outgoing
// connection are stand-ins. Keys and sealed items are real, made by Sharing.
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { vi } from 'vitest'
import { encodePublicKey } from '../../../src/Modules/Sharing/Infrastructure/PublicKey/encodePublicKey'
import { newIdentityKeys as createIdentityKeys } from '../../../src/Modules/Sharing/Infrastructure/Identity/newIdentityKeys'
import { sealEntry } from '../../../src/Modules/Sharing/Infrastructure/Sealing/sealEntry'

type Fields = Readonly<Record<string, unknown>>
type Listener = (event: unknown, request: unknown) => Promise<unknown>

function ask(subject: unknown, ...given: readonly unknown[]): unknown {
  return (subject as (...passed: readonly unknown[]) => unknown)(...given)
}

export interface Identity {
  readonly priv: { readonly sign: string; readonly box: string }
  readonly pub: { readonly sign: string; readonly box: string; readonly fingerprint: string }
}

export function newIdentity(): Identity {
  return ask(createIdentityKeys) as Identity
}

export interface TrustedKey {
  readonly fingerprint: string
  readonly label: string
  readonly sign: string
  readonly box: string
  readonly addedAt: number
}

export const trustedOf = (identity: Identity, label: string, addedAt = 1): TrustedKey => ({
  fingerprint: identity.pub.fingerprint,
  label,
  sign: identity.pub.sign,
  box: identity.pub.box,
  addedAt
})

// The key as it travels in a pairing request.
export function keyTextOf(identity: Identity): string {
  const { sign, box, fingerprint } = identity.pub
  return ask(encodePublicKey, { format: 'diffbro-key/2', sign, box, fingerprint }) as string
}

// An item sealed by one identity for others, as it travels.
export function sealedBy(
  sender: Identity,
  recipients: readonly TrustedKey[],
  entry: unknown
): Buffer {
  const signer = { priv: sender.priv, fingerprint: sender.pub.fingerprint }
  return Buffer.from(JSON.stringify(ask(sealEntry, entry, signer, recipients)))
}

const root = mkdtempSync(join(tmpdir(), 'diffbro-lan-channels-'))
export const mine = newIdentity()

interface Handlers {
  readonly onFrame: (frame: { header: Fields; body: Buffer | null }, wire: unknown) => void
  readonly isAccepted?: (header: Fields) => boolean
  readonly onClose?: (wire: unknown) => void
}

// What a computer this one dials does with a frame it is sent.
export type Remote = (
  frame: { header: Fields; body: Buffer | null },
  dialled: { reply: (header: Fields) => void; hangUp: () => void }
) => void

// The outside world, as the suite sets it and as the app left it.
export const world = {
  identity: mine,
  trusted: [] as TrustedKey[],
  // Names another key already wears.
  takenNames: [] as string[],
  snippetStore: null as string | null,
  clipboard: '',
  // What every open window was sent, by channel.
  sent: [] as [string, unknown][],
  logged: [] as string[],
  isListening: false,
  // Whether it announces itself, read when it last had to say.
  listens: 0,
  handlers: null as Handlers | null,
  onPeer: null as ((peer: Fields) => void) | null,
  remotes: new Map<string, Remote>(),
  dialled: [] as { address: string; header: Fields; body: Buffer | null }[],
  identityChanged: null as (() => void) | null
}

const listeners = new Map<string, Listener>()

vi.mock('electron', () => ({
  app: { ['getPath']: (): string => root },
  ['BrowserWindow']: {
    ['getAllWindows']: (): unknown[] => [
      {
        webContents: {
          send: (name: string, payload: unknown): void => {
            world.sent.push([name, payload])
          }
        }
      }
    ]
  },
  clipboard: { ['readText']: (): string => world.clipboard }
}))

const ranProgram = (
  ...[, , answered]: [string, string[], (fault: null, printed: { stdout: string }) => void]
): void => {
  answered(null, { stdout: 'Test Computer\n' })
}
vi.mock('child_process', () => ({ execFile: ranProgram, default: { execFile: ranProgram } }))
vi.mock('node:child_process', () => ({ execFile: ranProgram, default: { execFile: ranProgram } }))

// Sharing's trust store and identity, as main lends them under their legacy names.
vi.mock('../../../src/App/MainProcess/Sharing/sharingLent', () => ({
  SHARING_LENT: {
    ['getIdentity']: (): Promise<Identity> => Promise.resolve(world.identity),
    decryptionIdentities: (): Promise<Identity[]> => Promise.resolve([world.identity]),
    onIdentityPersisted: (listener: () => void): void => {
      world.identityChanged = listener
    },
    ['readTrusted']: (): Promise<TrustedKey[]> => Promise.resolve([...world.trusted]),
    storeTrusted: (key: Fields, fingerprint: string, label: string): Promise<void> => {
      const others = world.trusted.filter((known) => known.fingerprint !== fingerprint)
      world.trusted = [
        ...others,
        {
          fingerprint,
          label,
          sign: String(key['sign']),
          box: String(key['box']),
          addedAt: Date.now()
        }
      ]
      return Promise.resolve()
    },
    checkedTrustedName: (_fingerprint: string, label: string): Promise<Fields> =>
      Promise.resolve(world.takenNames.includes(label) ? { error: 'name-taken' } : { label }),
    removeTrusted: (fingerprint: string): Promise<Fields> => {
      world.trusted = world.trusted.filter((known) => known.fingerprint !== fingerprint)
      return Promise.resolve({ ok: true })
    }
  }
}))

vi.mock('../../../src/App/MainProcess/Vault/vault', () => ({
  VAULT: { storeText: (): string | null => world.snippetStore }
}))

vi.mock('../../../src/App/MainProcess/ErrorLog/appendLog', () => ({
  appendLog: (entry: Fields): void => {
    world.logged.push(String(entry['message']))
  }
}))

const done = (): Promise<void> => Promise.resolve()

// The two sockets of the session, as stand-ins.
const standInSockets = {
  interfaceAddresses: (): string[] => ['192.168.1.5'],
  listen: (_addresses: string[], handlers: Handlers): Promise<Fields> => {
    world.isListening = true
    world.listens += 1
    world.handlers = handlers
    return Promise.resolve({
      port: 4000,
      close: (): Promise<void> => {
        world.isListening = false
        return Promise.resolve()
      }
    })
  },
  discover: (opening: { onPeer: (peer: Fields) => void }): Promise<Fields> => {
    world.onPeer = opening.onPeer
    return Promise.resolve({ announce: done, query: done, sayGoodbye: done, close: done })
  }
}

// A connection this computer dials: reaches whatever the suite put at that address.
function dialledWire(address: string, handlers: Handlers): Fields {
  const wire: Record<string, unknown> = { remote: address }
  const hangUp = (): void => {
    handlers.onClose?.(wire)
  }
  wire['send'] = (header: Fields, body: Buffer | null = null): void => {
    world.dialled.push({ address, header, body })
    queueMicrotask(() => {
      world.remotes.get(address)?.(
        { header, body },
        {
          reply: (answer) => {
            handlers.onFrame({ header: answer, body: null }, wire)
          },
          hangUp
        }
      )
    })
  }
  wire['close'] = (): void => undefined
  // A real socket tells of its close a moment after it is dropped.
  wire['destroy'] = (): void => {
    queueMicrotask(hangUp)
  }
  return wire
}

const standInConnect = (endpoint: { address: string }, handlers: Handlers): Promise<Fields> =>
  world.remotes.has(endpoint.address)
    ? Promise.resolve(dialledWire(endpoint.address, handlers))
    : Promise.reject(new Error('ECONNREFUSED'))

// The module as the app starts it: the legacy main process lends Sharing,
// Electron's windows and the clipboard through App/Main's lanLent. The
// sockets and the connector are named here outright.
const { lanLent } = await import('../../../src/App/MainProcess/LAN/lanLent')
const { startModules } = await import('../../../src/App/MainProcess/startModules')
const { idleLegacyMain } = await import('../../App/MainProcess/Legacy/idleLegacyMain')

const modules = startModules({
  ...idleLegacyMain(),
  ipcMain: {
    handle: (name, listener): void => {
      listeners.set(name, listener)
    }
  },
  lan: {
    ...lanLent,
    sockets: standInSockets as never,
    connect: standInConnect as never
  }
})
modules.lan.start()
await vi.waitFor(() => {
  if (!world.isListening) throw new Error('sharing has not started')
})

export const settingsFile = join(root, 'lan.json')
const noticesFile = join(root, 'lan-notices.json')

type Answer = { ok: true; ['value']: unknown } | { ok: false; error: unknown } | null

// A request main refuses for its shape never reaches a handler: null here.
async function invoke(name: string, request: unknown): Promise<Answer> {
  const listener = listeners.get(name)
  if (!listener) throw new Error(`no handler for ${name}`)
  try {
    return (await listener({ sender: {} }, request)) as Answer
  } catch {
    return null
  }
}

// ── what the window asks ─────────────────────────────────────────────────────

export interface State {
  readonly isEnabled: boolean
  readonly isVisible: boolean
  readonly hasPopups: boolean
  readonly silencedUntil: number
  readonly name: string
  readonly isOnline: boolean
  readonly peers: { fp: string; name: string; version: number; isTrusted: boolean }[]
}

function stateOf(answer: Answer): State | null {
  return answer?.ok === true ? (answer.value as State) : null
}

export async function state(): Promise<State> {
  const told = stateOf(await invoke('lan:state', {}))
  if (!told) throw new Error('the state could not be read')
  return told
}

// Changes some settings. The patch is whatever the window sent; one main
// refuses for its shape changes nothing.
export async function update(patch: unknown): Promise<State> {
  return stateOf(await invoke('lan:update', patch)) ?? state()
}

export async function silence(choice: unknown): Promise<State> {
  return stateOf(await invoke('lan:silence', { choice })) ?? state()
}

// An answer, read by meaning: what it told, or why it refused. A request
// main refuses for its shape is refused as its channel refuses anything else.
function outcomeOf(answer: Answer, shapeRefusal: string): Fields {
  if (answer === null) return { refusal: shapeRefusal }
  return answer.ok ? { ...(answer.value as object | null) } : { refusal: answer.error }
}

export async function add(fingerprint: unknown): Promise<Fields> {
  return outcomeOf(await invoke('lan:add', { fingerprint }), 'not-reachable')
}

export async function submitCode(id: unknown, code: unknown): Promise<Fields> {
  return outcomeOf(await invoke('lan:submitCode', { id, code }), 'no-request')
}

export async function cancel(id: unknown): Promise<Fields> {
  return outcomeOf(await invoke('lan:cancel', { id }), 'no-request')
}

export async function confirm(id: unknown, isAccepted: unknown): Promise<Fields> {
  return outcomeOf(await invoke('lan:confirm', { id, isAccepted }), 'no-request')
}

export async function pasteCode(): Promise<Fields> {
  return outcomeOf(await invoke('lan:pasteCode', {}), 'no-code')
}

export async function send(asked: unknown): Promise<Fields> {
  return outcomeOf(await invoke('lan:send', asked), 'bad-request')
}

export async function offers(): Promise<Fields[]> {
  const answer = await invoke('lan:items', {})
  return answer?.ok === true ? (answer.value as Fields[]) : []
}

export async function openOffer(id: unknown): Promise<Fields> {
  return outcomeOf(await invoke('lan:openItem', { id }), 'gone')
}

export async function declineOffer(id: unknown): Promise<void> {
  await invoke('lan:declineItem', { id })
}

export async function stopSharing(fingerprint: unknown): Promise<Fields> {
  return outcomeOf(await invoke('lan:stopSharing', { fingerprint }), 'unknown-recipient')
}

// ── what reaches it from the network ─────────────────────────────────────────

// A connection someone opened to this computer, recording what was done to it.
export interface Incoming {
  readonly remote: string
  readonly sent: Fields[]
  readonly seen: { isClosed: boolean; isDestroyed: boolean }
  readonly hangUp: () => void
}

function incomingFrom(remote: string): Incoming & Fields {
  const sent: Fields[] = []
  const seen = { isClosed: false, isDestroyed: false }
  const wire = {
    remote,
    sent,
    seen,
    send: (header: Fields): void => {
      sent.push(header)
    },
    close: (): void => {
      seen.isClosed = true
    },
    destroy: (): void => {
      seen.isDestroyed = true
    },
    hangUp: (): void => {
      world.handlers?.onClose?.(wire)
    }
  }
  return wire
}

function incomingOf(from: string | Incoming): Incoming {
  return typeof from === 'string' ? incomingFrom(from) : from
}

function isRefused(header: Fields): boolean {
  return world.handlers?.isAccepted?.(header) === false
}

// A frame arriving from an address. One nobody accepts drops its sender unread.
export function arrive(
  header: Fields,
  body: Buffer | null = null,
  from: string | Incoming = '192.168.1.9'
): Incoming {
  const wire = incomingOf(from)
  if (isRefused(header)) wire.seen.isDestroyed = true
  else world.handlers?.onFrame({ header, body }, wire)
  return wire
}

// A computer announcing itself.
export function hear(peer: { fp: string; name: string; address: string; version?: number }): void {
  world.onPeer?.({ port: 5000, ttl: 120, version: 2, source: peer.address, ...peer })
}

// ── between cases ────────────────────────────────────────────────────────────

export function sentOn(channel: string): Fields[] {
  return world.sent.filter(([name]) => name === channel).map(([, payload]) => payload as Fields)
}

// The states every open window was told of.
export function toldStates(): State[] {
  return sentOn('lan:changed') as unknown as State[]
}

// Every open window is told of a change a moment after it happens.
export async function untilTold(channel: string, count = 1): Promise<void> {
  await vi.waitFor(
    () => {
      if (sentOn(channel).length < count) throw new Error(`nothing sent on ${channel}`)
    },
    { timeout: 3000 }
  )
}

// The trust store, as it is from now on. Sharing learns of it on its next change.
export async function trust(...keys: TrustedKey[]): Promise<void> {
  world.trusted = keys
  world.sent.length = 0
  hear({ fp: 'ee'.repeat(16), name: `refresh ${String(Date.now())}`, address: '192.168.1.250' })
  await untilTold('lan:changed')
  world.sent.length = 0
}

export async function resetWorld(): Promise<void> {
  world.takenNames = []
  world.snippetStore = null
  world.clipboard = ''
  world.remotes.clear()
  world.dialled.length = 0
  world.logged.length = 0
  for (const name of readdirSync(root)) rmSync(join(root, name), { force: true, recursive: true })
  // Turning sharing off ends every request that was going.
  await update({ isEnabled: false })
  await update({ isEnabled: true, isVisible: true, hasPopups: true, name: 'Me' })
  await trust()
}

// Notices that could not be delivered, by who they are for.
export function pendingNotices(): Fields {
  try {
    return JSON.parse(readFileSync(noticesFile, 'utf8')) as Fields
  } catch {
    return {}
  }
}

export function removeWorld(): void {
  rmSync(root, { force: true, recursive: true })
}
