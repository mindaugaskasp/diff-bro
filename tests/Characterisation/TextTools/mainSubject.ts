// The one file that knows where the main-process half of TextTools lives. The
// suites beside it were frozen through the conversion; only these bindings moved.
import { stat } from 'node:fs/promises'
import { startModules } from '../../../src/App/MainProcess/startModules'
import { hashBuffer } from '../../../src/Modules/Comparison/Infrastructure/hashBuffer'
import { hashFile as legacyHashFile } from '../../../src/Modules/Comparison/Infrastructure/hashFile'
import { createTranslator } from '../../../src/Shared/I18n/createTranslator'
import { idleLegacyMain } from '../../App/MainProcess/Legacy/idleLegacyMain'

type Listener = (event: unknown, request: unknown) => Promise<unknown>

// Electron's own answer, under Electron's own names.
type PickAnswer = Readonly<Record<'canceled', boolean>> & { readonly filePaths: readonly string[] }

const listeners = new Map<string, Listener>()
const asked: unknown[] = []
let pickAnswer: PickAnswer = { canceled: true, filePaths: [] }

// The module's channels as the app registers them, with the legacy main process
// lending what it still owns and a picker that answers as the suite tells it.
startModules({
  ...idleLegacyMain(),
  ipcMain: {
    handle: (name, listener): void => {
      listeners.set(name, listener)
    }
  },
  appendLog: () => undefined,
  hashBuffer,
  hashFile: legacyHashFile,
  stat,
  dialog: {
    showOpenDialog: (options) => {
      asked.push(options)
      return Promise.resolve(pickAnswer)
    }
  },
  translate: createTranslator('en')
})

function invoke(name: string, request: unknown): Promise<unknown> {
  const listener = listeners.get(name)
  if (!listener) throw new Error(`no handler for ${name}`)
  return listener({}, request)
}

export type CryptOutcome =
  { readonly ok: true; readonly text: string } | { readonly ok: false; readonly code: string }

const fieldsOf = (answer: unknown): Readonly<Record<string, unknown>> =>
  typeof answer === 'object' && answer !== null ? (answer as Record<string, unknown>) : {}

async function cryptOutcome(
  name: string,
  request: unknown,
  field: 'blob' | 'plaintext'
): Promise<CryptOutcome> {
  try {
    const answer = fieldsOf(await invoke(name, request))
    if (answer['ok'] !== true) return { ok: false, code: String(answer['error']) }
    return { ok: true, text: String(fieldsOf(answer['value'])[field]) }
  } catch {
    return { ok: false, code: 'bad-request' }
  }
}

export function encryptText(request: unknown): Promise<CryptOutcome> {
  return cryptOutcome('crypto:encryptText', request, 'blob')
}

export function decryptText(request: unknown): Promise<CryptOutcome> {
  return cryptOutcome('crypto:decryptText', request, 'plaintext')
}

export function decryptTextRaw(request: unknown): Promise<CryptOutcome> {
  return cryptOutcome('crypto:decryptTextRaw', request, 'plaintext')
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
export const pickerRequests: readonly unknown[] = asked

async function checksumOutcome(): Promise<ChecksumOutcome> {
  const answer = fieldsOf(await invoke('hash:file', {}))
  if (answer['ok'] !== true) return { kind: 'failed' }
  if (answer['value'] === null) return { kind: 'canceled' }
  const hashed = fieldsOf(answer['value'])
  return {
    kind: 'hashed',
    name: String(hashed['name']),
    size: Number(hashed['size']),
    digests: hashed['digests'] as Record<string, string>
  }
}

// Answers the picker with one path, or with a cancel, and asks for a checksum.
export function hashFile(pickedPath: string | null): Promise<ChecksumOutcome> {
  pickAnswer =
    pickedPath === null
      ? { canceled: true, filePaths: [] }
      : { canceled: false, filePaths: [pickedPath] }
  return checksumOutcome()
}

// The picker answering "not cancelled" with no path at all.
export function hashNoFile(): Promise<ChecksumOutcome> {
  pickAnswer = { canceled: false, filePaths: [] }
  return checksumOutcome()
}
