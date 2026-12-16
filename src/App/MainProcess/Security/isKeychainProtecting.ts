import { safeStorage } from 'electron'

// Linux's basic_text backend encrypts under a key written into Chromium itself,
// which protects nothing: it counts as no keychain, so keys are kept marked plain.
export function isKeychainProtecting(): boolean {
  if (!safeStorage.isEncryptionAvailable()) return false
  return process.platform !== 'linux' || safeStorage.getSelectedStorageBackend() !== 'basic_text'
}
