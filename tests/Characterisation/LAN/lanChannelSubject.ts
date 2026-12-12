// The one file that knows how sharing on the local network is served: its
// channels, what it sends every window, and what reaches it from the network.
// The suite beside it is frozen through the conversion; only these bindings move.
//
// No socket is opened: the listener, the multicast socket and every outgoing
// connection are stand-ins. Keys and sealed items are real, made by Sharing.
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { vi } from 'vitest'
import { createIdentityKeys, encodePublicKey, sealEntry } from '../../../src/main/sealing.js'

type Fields = Readonly<Record<string, unknown>>
type Listener = (event: unknown, ...given: unknown[]) => unknown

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
  ipcMain: {
    handle: (name: string, listener: Listener): void => {
      listeners.set(name, listener)
    }
  },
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

vi.mock('../../../src/main/share.js', () => ({
  ['getIdentity']: (): Promise<Identity> => Promise.resolve(world.identity),
  decryptionIdentities: (): Promise<Identity[]> => Promise.resolve([world.identity])
}))

vi.mock('../../../src/main/trustedKeys.js', () => ({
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
}))

vi.mock('../../../src/main/appData.js', () => ({
  ['readSnippetStore']: (): string | null => world.snippetStore
}))

vi.mock('../../../src/main/logger.js', () => ({
  appendLog: (entry: Fields): void => {
    world.logged.push(String(entry['message']))
  }
}))

vi.mock('../../../src/main/identityEvents.js', () => ({
  onIdentityPersisted: (listener: () => void): void => {
    world.identityChanged = listener
  }
}))

const done = (): Promise<void> => Promise.resolve()

// The two sockets of the session, as stand-ins.
vi.mock('../../../src/Modules/LAN/Infrastructure/platformSockets.js', () => ({
  platformSockets: (): Fields => ({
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
  })
}))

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

vi.mock('../../../src/main/lan/server.js', () => ({
  connectTo: (endpoint: { address: string }, handlers: Handlers): Promise<Fields> =>
    world.remotes.has(endpoint.address)
      ? Promise.resolve(dialledWire(endpoint.address, handlers))
      : Promise.reject(new Error('ECONNREFUSED'))
}))

const { registerLanIpc } = await import('../../../src/main/lan/lanIpc.js')
ask(registerLanIpc, { log: (message: string) => world.logged.push(message) })
await vi.waitFor(() => {
  if (!world.isListening) throw new Error('sharing has not started')
})

export const settingsFile = join(root, 'lan.json')
const noticesFile = join(root, 'lan-notices.json')

function invoke(name: string, ...given: unknown[]): Promise<unknown> {
  const listener = listeners.get(name)
  if (!listener) throw new Error(`no handler for ${name}`)
  return Promise.resolve(listener({ sender: {} }, ...given))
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

function stateOf(snapshot: unknown): State {
  const { enabled, visible, popups, online, peers, silencedUntil, name } = snapshot as Fields
  return {
    isEnabled: enabled === true,
    isVisible: visible === true,
    hasPopups: popups === true,
    silencedUntil: Number(silencedUntil),
    name: String(name),
    isOnline: online === true,
    peers: (peers as Fields[]).map(({ trusted, ...peer }) => ({
      ...(peer as { fp: string; name: string; version: number }),
      isTrusted: trusted === true
    }))
  }
}

const legacyPatch = (patch: unknown): unknown => {
  if (typeof patch !== 'object' || patch === null) return patch
  const { isEnabled, isVisible, hasPopups, ...others } = patch as Fields
  return {
    ...others,
    ...(isEnabled === undefined ? {} : { enabled: isEnabled }),
    ...(isVisible === undefined ? {} : { visible: isVisible }),
    ...(hasPopups === undefined ? {} : { popups: hasPopups })
  }
}

export async function state(): Promise<State> {
  return stateOf(await invoke('lan:state'))
}

// Changes some settings. The patch is whatever the window sent.
export async function update(patch: unknown): Promise<State> {
  return stateOf(await invoke('lan:update', legacyPatch(patch)))
}

export async function silence(choice: unknown): Promise<State> {
  return stateOf(await invoke('lan:silence', choice))
}

// Legacy answers say ok, matched and error; the suite reads them by meaning.
function outcomeOf(answer: unknown): Fields {
  const legacy = answer as Fields
  const others = Object.entries(legacy).filter(([key]) => !['ok', 'matched', 'error'].includes(key))
  return {
    ...Object.fromEntries(others),
    ...(legacy['matched'] === undefined ? {} : { isMatched: legacy['matched'] }),
    ...(legacy['error'] === undefined ? {} : { refusal: legacy['error'] })
  }
}

export async function add(fingerprint: unknown): Promise<Fields> {
  return outcomeOf(await invoke('lan:add', fingerprint))
}

export async function submitCode(id: unknown, code: unknown): Promise<Fields> {
  return outcomeOf(await invoke('lan:submitCode', id, code))
}

export async function cancel(id: unknown): Promise<Fields> {
  return outcomeOf(await invoke('lan:cancel', id))
}

export async function confirm(id: unknown, isAccepted: unknown): Promise<Fields> {
  return outcomeOf(await invoke('lan:confirm', id, isAccepted))
}

export async function pasteCode(): Promise<Fields> {
  return outcomeOf(await invoke('lan:pasteCode'))
}

export async function send(asked: unknown): Promise<Fields> {
  return outcomeOf(await invoke('lan:send', asked))
}

export async function offers(): Promise<Fields[]> {
  return (await invoke('lan:items')) as Fields[]
}

export async function openOffer(id: unknown): Promise<Fields> {
  return outcomeOf(await invoke('lan:openItem', id))
}

export async function declineOffer(id: unknown): Promise<void> {
  await invoke('lan:declineItem', id)
}

export async function stopSharing(fingerprint: unknown): Promise<Fields> {
  return outcomeOf(await invoke('lan:stopSharing', fingerprint))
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
  return sentOn('lan:changed').map(stateOf)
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
