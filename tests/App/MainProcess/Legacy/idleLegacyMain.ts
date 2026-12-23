import type { LegacyMain } from '../../../../src/App/MainProcess/startModules'

// A legacy main process that lends everything and does nothing. A test spreads
// it and replaces what its own module is lent. The temp directory is no
// directory at all, so no launch sweep can reach a real one.
export function idleLegacyMain(): LegacyMain {
  return {
    ipcMain: { handle: (): void => undefined },
    isOwnFrame: () => true,
    appendLog: (): void => undefined,
    hashBuffer: () => ({}),
    hashFile: () => Promise.resolve({}),
    stat: () => Promise.resolve({ size: 0 }),
    dialog: { showOpenDialog: () => Promise.resolve({ canceled: true, filePaths: [] }) },
    translate: (key) => key,
    clipboard: {
      text: () => Promise.resolve(''),
      putText: () => Promise.resolve(),
      putFlavours: () => Promise.resolve()
    },
    app: { ['getPath']: () => '', on: (): void => undefined },
    mail: {
      addressesFor: () => Promise.resolve({ error: 'unknown-recipient' }),
      sealAndWrite: () => Promise.resolve({ canceled: true }),
      ['getIdentity']: () => Promise.resolve({}),
      pubWithLabel: () => Promise.resolve({ fingerprint: '' }),
      keyFileBasename: () => 'key.diffbrokey',
      encodePublicKey: () => '',
      guardIdentity: (run) => run,
      isSafeMailtoUrl: () => false,
      windowOf: () => undefined,
      showMessageBox: () => Promise.resolve({ response: 1 }),
      openExternal: () => Promise.resolve(),
      showItemInFolder: (): void => undefined
    },
    sharing: { routes: [] },
    merge: { routes: [] },
    snippets: { routes: [] },
    comparison: { routes: [] },
    imageExport: { routes: [] },
    vault: {
      routes: [],
      syncRoutes: [],
      folder: () => '',
      fileAt: (fileName) => fileName,
      settings: () => ({})
    },
    cli: { routes: [] },
    runner: {
      settingsFile: () => '',
      isSecretSnippet: () => false,
      senderOf: () => ({
        id: 0,
        isDestroyed: () => true,
        send: (): void => undefined,
        once: (): void => undefined
      }),
      showMessageBox: () => Promise.resolve({ response: 0 }),
      showOpenDialog: () => Promise.resolve({ canceled: true, filePaths: [] }),
      homedir: () => ''
    },
    claude: {
      profile: () => '',
      vaultKey: () => Promise.resolve(null),
      showMessageBox: () => Promise.resolve({ response: 1 }),
      launch: () => ({ exePath: '', appPath: null }),
      announceInbox: (): void => undefined,
      watchFolder: (): void => undefined,
      homedir: () => '',
      platform: 'linux',
      environment: () => ({}),
      runProgram: () => Promise.resolve()
    },
    lan: {
      ['getIdentity']: () => Promise.resolve({ priv: { sign: '' }, pub: { fingerprint: '' } }),
      decryptionIdentities: () => Promise.resolve([]),
      ['readTrusted']: () => Promise.resolve([]),
      storeTrusted: () => Promise.resolve(),
      removeTrusted: () => Promise.resolve(),
      checkedTrustedName: () => Promise.resolve({ error: 'name-taken' }),
      pairingKeyText: () => '',
      parsePairingKey: () => ({}),
      sealEntry: () => ({}),
      openSealedWith: () => ({ error: 'not-for-you' }),
      ttlError: () => 'invalid-ttl',
      isSecretSnippet: () => true,
      profileFile: (name) => name,
      platform: 'linux',
      env: {},
      hostname: () => 'idle',
      run: () => Promise.resolve(''),
      clipboardText: () => Promise.resolve(''),
      tellWindows: (): void => undefined,
      appendLog: (): void => undefined,
      onIdentityPersisted: (): void => undefined,
      // A machine with no private address: nothing is ever opened.
      sockets: {
        interfaceAddresses: () => [],
        listen: () => Promise.reject(new Error('idle')),
        discover: () => Promise.reject(new Error('idle'))
      }
    }
  }
}
