import type { ModuleApi } from '../composePreload'

type LegacyAnswer = Readonly<Record<string, unknown>>
type SendSync = (name: string, request: unknown) => unknown
type Box = Parameters<ModuleApi['openText']>[0]['box']
type StoreName = Parameters<ModuleApi['saveStore']>[0]['name']
type Moved = Awaited<ReturnType<ModuleApi['chooseStorageFolder']>>

export interface LegacyVaultApi {
  readonly vaultEncrypt: (plaintext: string, aad: string) => Promise<unknown>
  // Null is an entry that does not open; an error is the key or the request.
  readonly vaultDecrypt: (box: Box, aad: string) => Promise<unknown>
  // Answered while the window waits, so its stores can read during setup.
  readonly storeLoad: (name: unknown) => unknown
  readonly storeSave: (name: StoreName, contents: string) => Promise<LegacyAnswer>
  readonly storeReveal: (name: unknown) => Promise<LegacyAnswer>
  readonly ['dataDirGet']: () => Promise<unknown>
  readonly ['dataDirChoose']: () => Promise<LegacyAnswer>
  readonly ['dataDirReset']: () => Promise<LegacyAnswer>
  readonly ['dataDirReveal']: () => Promise<LegacyAnswer>
  readonly relaunch: () => Promise<unknown>
}

const BAD_REQUEST: LegacyAnswer = { error: 'bad-request' }
const DONE: LegacyAnswer = { ok: true }

const movedAnswer = (answer: Moved): LegacyAnswer =>
  answer.ok ? { ok: true, dir: answer.value.dir } : { canceled: true }

type Cipher = Pick<LegacyVaultApi, 'vaultEncrypt' | 'vaultDecrypt'>
type Stores = Pick<LegacyVaultApi, 'storeLoad' | 'storeSave' | 'storeReveal'>
type Folder = Omit<LegacyVaultApi, keyof Cipher | keyof Stores>

// A request main refuses for its shape is an answer to the legacy stores,
// never a rejection: they keep their entries and say so.
function cipherApi(modules: ModuleApi): Cipher {
  return {
    vaultEncrypt: async (plaintext, aad): Promise<unknown> => {
      try {
        const answer = await modules.sealText({ plaintext, aad })
        return answer.ok ? answer.value : { error: answer.error }
      } catch {
        return BAD_REQUEST
      }
    },
    vaultDecrypt: async (box, aad): Promise<unknown> => {
      try {
        const answer = await modules.openText({ box, aad })
        return answer.ok ? answer.value : { error: answer.error }
      } catch {
        return BAD_REQUEST
      }
    }
  }
}

function storeApi(modules: ModuleApi, sendSync: SendSync): Stores {
  return {
    storeLoad: (name): unknown => {
      const answer = sendSync('store:load', { name })
      return typeof answer === 'object' && answer !== null ? Reflect.get(answer, 'value') : null
    },
    storeSave: async (name, contents): Promise<LegacyAnswer> => {
      try {
        await modules.saveStore({ name, contents })
        return DONE
      } catch {
        return BAD_REQUEST
      }
    },
    storeReveal: async (name): Promise<LegacyAnswer> => {
      const answer = await modules.revealStore({ name })
      return answer.ok ? DONE : { error: answer.error }
    }
  }
}

function folderApi(modules: ModuleApi): Folder {
  return {
    ['dataDirGet']: async (): Promise<unknown> => {
      const answer = await modules.storageFolder({})
      return answer.ok ? answer.value : null
    },
    ['dataDirChoose']: async (): Promise<LegacyAnswer> =>
      movedAnswer(await modules.chooseStorageFolder({})),
    ['dataDirReset']: async (): Promise<LegacyAnswer> =>
      movedAnswer(await modules.resetStorageFolder({})),
    ['dataDirReveal']: async (): Promise<LegacyAnswer> => {
      await modules.revealStorageFolder({})
      return DONE
    },
    relaunch: (): Promise<unknown> => modules.relaunchApp({})
  }
}

// The vault's channels under the names and shapes the legacy stores and
// settings still use. Each goes when its caller converts.
export function legacyVaultApi(modules: ModuleApi, sendSync: SendSync): LegacyVaultApi {
  return { ...cipherApi(modules), ...storeApi(modules, sendSync), ...folderApi(modules) }
}
