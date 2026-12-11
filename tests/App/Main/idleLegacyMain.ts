import type { LegacyMain } from '../../../src/App/Main/startModules'

// A legacy main process that lends everything and does nothing. A test spreads
// it and replaces what its own module is lent. The temp directory is no
// directory at all, so no launch sweep can reach a real one.
export function idleLegacyMain(): LegacyMain {
  return {
    ipcMain: { handle: (): void => undefined },
    appendLog: (): void => undefined,
    hashBuffer: () => ({}),
    hashFile: () => Promise.resolve({}),
    stat: () => Promise.resolve({ size: 0 }),
    kdf: {
      SCRYPT_PARAMS: { N: 2, r: 1, p: 1 },
      scryptParamsFor: () => null,
      deriveKey: () => Promise.resolve(new Uint8Array(0))
    },
    dialog: { showOpenDialog: () => Promise.resolve({ canceled: true, filePaths: [] }) },
    translate: (key) => key,
    clipboard: {
      ['readText']: () => '',
      ['writeText']: (): void => undefined,
      clear: (): void => undefined,
      ['writeBuffer']: (): void => undefined
    },
    app: { ['getPath']: () => '', on: (): void => undefined }
  }
}
