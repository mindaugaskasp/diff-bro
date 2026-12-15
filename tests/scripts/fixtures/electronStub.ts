// Stands in for `electron` when seed-worker.cjs runs under plain Node: loaded with --import, it
// answers every `require('electron')` with this file, and keeps keys unwrapped as Electron does
// when no keychain is available.
import { registerHooks } from 'node:module'

const PROFILE_FLAG = '--user-data-dir='

registerHooks({
  resolve: (specifier, context, nextResolve) =>
    specifier === 'electron'
      ? { url: import.meta.url, shortCircuit: true }
      : nextResolve(specifier, context)
})

export const app = {
  setName: (): undefined => undefined,
  ['getPath']: (): string =>
    process.argv.find((arg) => arg.startsWith(PROFILE_FLAG))?.slice(PROFILE_FLAG.length) ?? '',
  whenReady: (): Promise<void> => Promise.resolve(),
  exit: (code: number): never => process.exit(code)
}

export const safeStorage = {
  isEncryptionAvailable: (): boolean => false
}
