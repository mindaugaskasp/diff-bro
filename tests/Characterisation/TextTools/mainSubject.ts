// The one file that knows where the main-process half of TextTools lives. The
// suites beside it are frozen through the conversion; only these bindings move.
import { vi } from 'vitest'

type Listener = (event: unknown, ...given: readonly unknown[]) => unknown

// Electron's own answer, under Electron's own names.
type PickAnswer = Readonly<Record<'canceled', boolean>> & { readonly filePaths: readonly string[] }

const electron = vi.hoisted(() => ({
  listeners: new Map<string, Listener>(),
  asked: [] as unknown[],
  answer: { canceled: true, filePaths: [] as string[] }
}))

vi.mock('electron', () => ({
  app: {},
  ipcMain: {
    handle: (name: string, listener: Listener): void => {
      electron.listeners.set(name, listener)
    }
  },
  dialog: {
    showOpenDialog: (options: unknown): Promise<PickAnswer> => {
      electron.asked.push(options)
      return Promise.resolve(electron.answer)
    }
  }
}))

const { registerHashIpc } = await import('../../../src/main/hashTools.js')
const { registerTextToolsIpc } = await import('../../../src/main/textTools.js')
registerTextToolsIpc()
registerHashIpc()

function invoke(name: string, ...given: readonly unknown[]): unknown {
  const listener = electron.listeners.get(name)
  if (!listener) throw new Error(`no handler for ${name}`)
  return listener({}, ...given)
}

export type CryptOutcome =
  { readonly ok: true; readonly text: string } | { readonly ok: false; readonly code: string }

// The legacy handlers answer in English sentences; the suites hold them to codes.
const CODES: Readonly<Record<string, string>> = {
  'Not a valid encrypted blob.': 'invalid-blob',
  'Wrong passphrase, or the data is corrupted.': 'wrong-passphrase',
  'Enter the ciphertext, key, and IV.': 'bad-request',
  'Key must be 32 bytes (64 hex digits or base64) for AES-256.': 'bad-key',
  'IV must be 16 bytes (32 hex digits or base64).': 'bad-iv',
  'Ciphertext must be whole 16-byte blocks (hex or base64).': 'bad-ciphertext',
  'Decryption failed — wrong key or IV, or the data is corrupted.': 'decrypt-failed'
}

const fieldsOf = (request: unknown): Readonly<Record<string, unknown>> =>
  typeof request === 'object' && request !== null ? (request as Record<string, unknown>) : {}

function decryptOutcome(answer: unknown): CryptOutcome {
  const { ok, plaintext, error } = fieldsOf(answer)
  if (ok === true) return { ok: true, text: String(plaintext) }
  return { ok: false, code: CODES[String(error)] ?? `unknown: ${String(error)}` }
}

export async function encryptText(request: unknown): Promise<CryptOutcome> {
  const { plaintext, passphrase, algorithm } = fieldsOf(request)
  try {
    const blob = await invoke('crypto:encryptText', plaintext, passphrase, algorithm)
    return { ok: true, text: String(blob) }
  } catch {
    return { ok: false, code: 'bad-request' }
  }
}

export async function decryptText(request: unknown): Promise<CryptOutcome> {
  const { blob, passphrase } = fieldsOf(request)
  return decryptOutcome(await invoke('crypto:decryptText', blob, passphrase))
}

export async function decryptTextRaw(request: unknown): Promise<CryptOutcome> {
  return decryptOutcome(await invoke('crypto:decryptTextRaw', request))
}

export type ChecksumOutcome =
  | { readonly kind: 'canceled' }
  | { readonly kind: 'failed' }
  | {
      readonly kind: 'hashed'
      readonly name: string
      readonly size: number
      readonly digests: Readonly<Record<string, string>>
    }

// What the picker was asked for, each time it was shown.
export const pickerRequests: readonly unknown[] = electron.asked

// Answers the picker with one path, or with a cancel, and asks for a checksum.
export async function hashFile(pickedPath: string | null): Promise<ChecksumOutcome> {
  electron.answer =
    pickedPath === null
      ? { canceled: true, filePaths: [] }
      : { canceled: false, filePaths: [pickedPath] }
  const answer = fieldsOf(await invoke('hash:file'))
  if (answer['canceled'] === true) return { kind: 'canceled' }
  if (typeof answer['error'] === 'string') return { kind: 'failed' }
  return {
    kind: 'hashed',
    name: String(answer['name']),
    size: Number(answer['size']),
    digests: answer['digests'] as Record<string, string>
  }
}

// The picker answering "not cancelled" with no path at all.
export async function hashNoFile(): Promise<ChecksumOutcome> {
  electron.answer = { canceled: false, filePaths: [] }
  const answer = fieldsOf(await invoke('hash:file'))
  return answer['canceled'] === true ? { kind: 'canceled' } : { kind: 'failed' }
}
