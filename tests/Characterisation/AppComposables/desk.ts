// The window the composables run in: the app's own stores over a fresh
// profile, and main as a script whose cipher is real and whose key can be
// made unavailable.
import { randomBytes } from 'node:crypto'
import { createPinia, setActivePinia } from 'pinia'
import { useTabsStore } from '../../../src/App/RendererProcess/Tabs/useTabsStore'
import type { Box } from '../../../src/Modules/Vault/Domain/Box'
import { openText } from '../../../src/Modules/Vault/Infrastructure/openText'
import { sealText } from '../../../src/Modules/Vault/Infrastructure/sealText'
import type { DiffTab } from '../../../src/Modules/Tabs/Domain/Tab/DiffTab'

const KEY_UNAVAILABLE = { ok: false, error: 'vault-key-unavailable' }

interface Keychain {
  readonly key: Uint8Array
  isLocked: boolean
}

const keychain: Keychain = { key: randomBytes(32), isLocked: false }

function cipherChannels(): object {
  return {
    sealText: async ({ plaintext, aad }: { plaintext: string; aad: string }): Promise<object> =>
      Promise.resolve(
        keychain.isLocked
          ? KEY_UNAVAILABLE
          : { ok: true, value: sealText(keychain.key, plaintext, aad) }
      ),
    openText: async ({ box, aad }: { box: Partial<Box>; aad: string }): Promise<object> => {
      const opened = keychain.isLocked ? null : openText(keychain.key, box, aad)
      return Promise.resolve(opened === null ? KEY_UNAVAILABLE : { ok: true, value: opened })
    }
  }
}

// Main's channels: the cipher, and whatever a case adds or replaces.
export function installMain(channels: object = {}): void {
  Reflect.set(window, 'api', { ...cipherChannels(), ...channels })
}

export function removeMain(): void {
  Reflect.deleteProperty(window, 'api')
}

// The vault's key cannot be had: nothing seals or opens.
export function lockKey(): void {
  keychain.isLocked = true
}

// A window on a fresh profile, with its first tab open.
export function freshDesk(channels: object = {}): void {
  setActivePinia(createPinia())
  localStorage.clear()
  keychain.isLocked = false
  installMain(channels)
  useTabsStore().init()
}

export function activeTab(): DiffTab {
  const tab = useTabsStore().activeTab
  if (!tab) throw new Error('no tab is open')
  return tab
}

// Lets the promises already settled run their callbacks.
export async function settle(): Promise<void> {
  await new Promise((resolve) => {
    setTimeout(resolve, 0)
  })
}

const FILE = (name: string): { path: string; name: string; content: string } => ({
  path: `/tmp/${name}`,
  name,
  content: `content of ${name}`
})

export interface PairSnapshot {
  readonly mode: string
  readonly left: { path: string; name: string; content: string }
  readonly right: { path: string; name: string; content: string }
}

export const pairOf = (left: string, right: string): PairSnapshot => ({
  mode: 'files',
  left: FILE(left),
  right: FILE(right)
})
