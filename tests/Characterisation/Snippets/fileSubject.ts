// The one file that knows where the snippet file is served: sealing a bundle
// of snippets under a passphrase into a file the person picks, and opening
// one back. The suite beside it is frozen through the conversion; only these
// bindings move.
//
// Electron's dialogs are stand-ins, and so is this machine's identity and
// its trust store, which are the Sharing module's.
import { generateKeyPairSync } from 'node:crypto'
import { vi } from 'vitest'
import { composePreload } from '../../../src/App/Preload/composePreload'
import { legacySnippetsApi } from '../../../src/App/Preload/legacySnippetsApi'
import type { Route } from '../../../src/Shared/Ipc/route'

type Fields = Readonly<Record<string, unknown>>
type Listener = (event: unknown, ...given: readonly unknown[]) => unknown

export interface Signer {
  readonly priv: { readonly sign: string }
  readonly pub: { readonly sign: string; readonly fingerprint: string }
}

interface Script {
  // The keychain refuses, so this machine cannot sign.
  isIdentityLocked: boolean
  // What the open and save dialogs answer: a path, or null when closed.
  openPath: string | null
  savePath: string | null
  // What each dialog was shown with.
  readonly dialogs: Fields[]
  // The keys this machine trusts.
  trusted: Fields[]
}

const newScript = (): Script => ({
  isIdentityLocked: false,
  openPath: null,
  savePath: null,
  dialogs: [],
  trusted: []
})

export function newSigner(fingerprint: string): Signer {
  const pair = generateKeyPairSync('ed25519')
  return {
    priv: { sign: pair.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString() },
    pub: { sign: pair.publicKey.export({ type: 'spki', format: 'pem' }).toString(), fingerprint }
  }
}

const world: { script: Script; signer: Signer; handlers: Map<string, Listener> } = {
  script: newScript(),
  signer: newSigner('this-machine'),
  handlers: new Map()
}

function pickedAnswer(path: string | null, field: 'filePaths' | 'filePath'): Fields {
  if (path === null) return { canceled: true, filePaths: [] }
  return { canceled: false, [field]: field === 'filePaths' ? [path] : path }
}

vi.mock('electron', () => ({
  ipcMain: {
    handle: (channel: string, listener: Listener): void => {
      world.handlers.set(channel, listener)
    }
  },
  dialog: {
    showOpenDialog: (options: Fields): Promise<Fields> => {
      world.script.dialogs.push(options)
      return Promise.resolve(pickedAnswer(world.script.openPath, 'filePaths'))
    },
    showSaveDialog: (options: Fields): Promise<Fields> => {
      world.script.dialogs.push(options)
      return Promise.resolve(pickedAnswer(world.script.savePath, 'filePath'))
    }
  }
}))

vi.mock('../../../src/main/share.js', () => ({
  // The class is loaded with the process, so it is the one the glue tests for.
  ['getIdentity']: async (): Promise<Signer> => {
    if (!world.script.isIdentityLocked) return world.signer
    const sharing = await import('../../../src/Modules/Sharing/Domain/IdentityUnavailableError')
    throw new sharing.IdentityUnavailableError()
  },
  ['readTrusted']: (): Promise<Fields[]> => Promise.resolve(world.script.trusted)
}))

// A legacy answer, read by meaning: what it told, why it refused, or that the
// person closed the dialog.
function toldBy(answer: unknown): Fields {
  const { error, canceled: isClosed, ...rest } = answer as Fields
  if (isClosed === true) return { isCancelled: true }
  if (error !== undefined) return { refusal: error }
  return Object.fromEntries(Object.entries(rest).filter(([name]) => name !== 'ok'))
}

export interface SnippetFiles {
  readonly script: Script
  // This machine's signing key, as a key someone trusts under a name.
  readonly ownKey: () => Fields
  readonly exportSnippets: (
    ...given: [bundle: unknown, passphrase: unknown, defaultName?: unknown]
  ) => Promise<Fields>
  readonly importSnippets: (passphrase: unknown) => Promise<Fields>
}

// A fresh process: its own identity, nothing trusted, both dialogs closed.
export async function openSnippetFiles(): Promise<SnippetFiles> {
  vi.resetModules()
  Object.assign(world, { script: newScript(), handlers: new Map() })
  const glue = (await import('../../../src/main/snippets.js')) as unknown as {
    snippets: { routes: Route[] }
  }
  const { registerChannels } = await import('../../../src/Shared/Ipc/registerChannels')
  const host = {
    listen: (name: string, listener: Listener): void => void world.handlers.set(name, listener)
  }
  registerChannels(host, glue.snippets.routes, (): void => undefined)
  const api = legacySnippetsApi(
    composePreload((name, request) => Promise.resolve(world.handlers.get(name)?.({}, request)))
  )
  return {
    script: world.script,
    ownKey: () => ({ ...world.signer.pub, label: 'Me' }),
    exportSnippets: async (...given) => toldBy(await api.exportSnippets(...given)),
    importSnippets: async (passphrase) => toldBy(await api.importSnippets(passphrase))
  }
}

// The names of the fields a file's JSON holds, in order.
export const fieldNamesOf = (text: string): string[] =>
  Object.keys(JSON.parse(text) as object).toSorted()
