// The one file that knows what the Mail module is lent by main: Sharing's
// trust store, sealer and identity key, the App shell's link policy, and
// Electron's dialog and shell. The suite beside it is frozen through the
// conversion; only these bindings move.
//
// Electron and Sharing's lender are stand-ins that record what they were
// asked; no mail client is ever opened.
import { vi } from 'vitest'

type Fields = Readonly<Record<string, unknown>>
type Recorder = (...given: unknown[]) => unknown

interface ShownWindow {
  readonly name: string
  readonly webContents: object
}

interface World {
  readonly asked: unknown[][]
  readonly windows: ShownWindow[]
}

export const world: World = { asked: [], windows: [] }

const recorder =
  (name: string, answer: unknown): Recorder =>
  (...given) => {
    world.asked.push([name, ...given])
    return answer
  }

// Electron's objects, whose methods e2e replaces in place: the lender must
// look them up when it is called.
const electron = {
  dialog: { showMessageBox: recorder('showMessageBox', Promise.resolve({ response: 0 })) },
  shell: {
    openExternal: recorder('openExternal', Promise.resolve()),
    showItemInFolder: recorder('showItemInFolder', undefined)
  }
}

vi.mock('electron', () => ({
  ['BrowserWindow']: {
    fromWebContents: (contents: unknown): unknown =>
      world.windows.find((open) => open.webContents === contents) ?? null,
    ['getAllWindows']: (): ShownWindow[] => world.windows
  },
  dialog: electron.dialog,
  shell: electron.shell
}))

vi.mock('../../../src/App/MainProcess/Sharing/sharingLent', () => ({
  SHARING_LENT: {
    addressesFor: recorder('addressesFor', Promise.resolve({ ok: true })),
    sealAndWrite: recorder('sealAndWrite', Promise.resolve({ ok: true, path: '/out/x.diffbro' })),
    ['getIdentity']: recorder('getIdentity', Promise.resolve({ pub: { fingerprint: 'me' } })),
    pubWithLabel: recorder('pubWithLabel', Promise.resolve({ label: 'Me' })),
    keyFileBasename: recorder('keyFileBasename', 'Me-diffbro-key.diffbrokey')
  }
}))

export interface MailLender {
  readonly addressesFor: (fingerprints: unknown) => Promise<unknown>
  readonly sealAndWrite: (request: Fields) => Promise<unknown>
  readonly ['getIdentity']: () => Promise<unknown>
  readonly pubWithLabel: (label: unknown) => Promise<unknown>
  readonly keyFileBasename: (label: string, fingerprint: string) => string
  readonly encodePublicKey: (pub: unknown) => unknown
  readonly guardIdentity: (run: () => Promise<unknown>) => () => Promise<unknown>
  readonly isSafeMailtoUrl: (url: unknown, options: Fields) => boolean
  readonly windowOf: (sender: unknown) => unknown
  readonly showMessageBox: (parent: unknown, options: Fields) => Promise<unknown>
  readonly openExternal: (url: string) => Promise<unknown>
  readonly showItemInFolder: (path: string) => void
}

export async function loadLender(): Promise<MailLender> {
  vi.resetModules()
  world.asked.length = 0
  world.windows.length = 0
  const { mailLent } = await import('../../../src/App/MainProcess/Mail/mailLent')
  return mailLent as unknown as MailLender
}

export function openWindow(name: string): ShownWindow {
  const made = { name, webContents: { page: name } }
  world.windows.push(made)
  return made
}

// Replaces one of Electron's methods in place, as e2e does.
export function replaceOnElectron(owner: 'dialog' | 'shell', name: string, answer: unknown): void {
  Object.assign(electron[owner], { [name]: recorder(`replaced ${name}`, answer) })
}

// The fault a locked keychain raises, of the class the lender loaded.
export async function identityUnavailable(): Promise<Error> {
  const errors =
    await import('../../../src/Modules/Sharing/Domain/Identity/IdentityUnavailableError')
  return new errors.IdentityUnavailableError()
}
