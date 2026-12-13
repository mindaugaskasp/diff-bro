// The one file that knows what the LAN module is lent by main: Sharing's
// identity, trust store and sealing, the profile, the machine, and Electron's
// windows and clipboard. The suite beside it is frozen through the
// conversion; only these bindings move. No socket is opened here.
//
// Electron, Sharing's lender, the stored library, the program runner and the
// log are stand-ins that record what they were asked.
import { syncBuiltinESMExports } from 'node:module'
import os from 'node:os'
import { vi } from 'vitest'

type Recorder = (...given: unknown[]) => unknown

interface ShownWindow {
  readonly webContents: { readonly sent: unknown[][]; send(...given: unknown[]): void }
}

interface World {
  readonly asked: unknown[][]
  readonly windows: ShownWindow[]
  readonly stores: Map<string, string>
  clipboardText: string
  // What the next program run writes, or the fault it fails with.
  ran: { readonly stdout: string } | Error
}

export const world: World = {
  asked: [],
  windows: [],
  stores: new Map(),
  clipboardText: '',
  ran: { stdout: '' }
}

const recorder =
  (name: string, answer?: unknown): Recorder =>
  (...given) => {
    world.asked.push([name, ...given])
    return answer
  }

vi.mock('electron', () => ({
  app: {
    ['getPath']: (name: string): string => (name === 'userData' ? '/profiles/jane' : '/elsewhere')
  },
  ['BrowserWindow']: { ['getAllWindows']: (): ShownWindow[] => world.windows },
  clipboard: { ['readText']: (): string => world.clipboardText }
}))

vi.mock('../../../src/App/MainProcess/Sharing/sharingLent', () => ({
  SHARING_LENT: {
    ['getIdentity']: recorder('getIdentity', Promise.resolve('IDENTITY')),
    decryptionIdentities: recorder('decryptionIdentities', Promise.resolve(['IDENTITY'])),
    ['readTrusted']: recorder('readTrusted', Promise.resolve([])),
    storeTrusted: recorder('storeTrusted', Promise.resolve()),
    removeTrusted: recorder('removeTrusted', Promise.resolve({ ok: true })),
    checkedTrustedName: recorder('checkedTrustedName', Promise.resolve({ label: 'Ana' })),
    onIdentityPersisted: recorder('onIdentityPersisted')
  }
}))

vi.mock('../../../src/App/MainProcess/Vault/vault', () => ({
  VAULT: { storeText: (name: string): string | null => world.stores.get(name) ?? null }
}))

vi.mock('../../../src/App/MainProcess/ErrorLog/appendLog', () => ({
  appendLog: recorder('appendLog')
}))

// Node's execFile, which promisify answers as { stdout, stderr }.
function execFile(file: unknown, args: unknown): void {
  world.asked.push(['execFile', file, args])
}

const programs = vi.hoisted(() => {
  const ranAsPromised = async (
    ...[file, args]: unknown[]
  ): Promise<{ stdout: string; stderr: string }> => {
    execFile(file, args)
    const { ran } = world
    return ran instanceof Error ? Promise.reject(ran) : Promise.resolve({ ...ran, stderr: '' })
  }
  return {
    execFile: Object.assign(execFile, {
      [Symbol.for('nodejs.util.promisify.custom')]: ranAsPromised
    })
  }
})
vi.mock('child_process', () => ({ ...programs, default: programs }))
vi.mock('node:child_process', () => ({ ...programs, default: programs }))

export type LanLender = Readonly<Record<string, unknown>>

export async function loadLender(): Promise<LanLender> {
  vi.resetModules()
  world.asked.length = 0
  world.windows.length = 0
  world.stores.clear()
  world.clipboardText = ''
  world.ran = { stdout: '' }
  const { lanLent } = await import('../../../src/App/MainProcess/LAN/lanLent')
  return { ...lanLent }
}

// Calls one of the lender's functions by name.
export function call(lender: LanLender, name: string, ...given: unknown[]): unknown {
  return (lender[name] as Recorder)(...given)
}

export function openWindow(): ShownWindow {
  const made: ShownWindow = {
    webContents: {
      sent: [],
      send(...given): void {
        this.sent.push(given)
      }
    }
  }
  world.windows.push(made)
  return made
}

// The machine's name, as the OS answers it.
export function nameMachine(name: string): void {
  vi.spyOn(os, 'hostname').mockReturnValue(name)
  syncBuiltinESMExports()
}

export function closeLender(): void {
  vi.restoreAllMocks()
  syncBuiltinESMExports()
}
