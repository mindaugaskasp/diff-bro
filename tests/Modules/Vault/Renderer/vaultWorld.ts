import { randomBytes } from 'node:crypto'
import { type Pinia, createPinia } from 'pinia'
import type { VaultClient } from '../../../../src/Modules/Vault/Contract/VaultClient'
import { openText } from '../../../../src/Modules/Vault/Infrastructure/openText'
import { sealText } from '../../../../src/Modules/Vault/Infrastructure/sealText'
import { createVaultStore } from '../../../../src/Modules/Vault/Renderer/createVaultStore'
import type { VaultStore } from '../../../../src/Modules/Vault/Renderer/VaultStore'
import { ok } from '../../../../src/Shared/Kernel/ok'
import type { Fields } from '../../../../src/Modules/Vault/Renderer/Fields'
import type { VaultSharing } from '../../../../src/Modules/Vault/Renderer/VaultSharing'

const HOUR_MS = 3_600_000

export interface VaultWorld {
  readonly pinia: Pinia
  readonly store: VaultStore
  // The key main seals under; it never reaches the store.
  readonly key: Uint8Array
  readonly registered: unknown[][]
  readonly exported: { sealable: Fields; fingerprints: readonly string[] }[]
  readonly sharing: { exportAnswer: Fields; importAnswer: Fields }
}

function clientUnder(key: Uint8Array): VaultClient {
  return {
    sealText: ({ plaintext, aad }) => Promise.resolve(ok(sealText(key, plaintext, aad))),
    openText: ({ box, aad }) => Promise.resolve(ok(openText(key, box, aad)))
  }
}

function sharingOf(world: Pick<VaultWorld, 'exported' | 'sharing'>): VaultSharing {
  return {
    ttlSpan: (hours) => hours * HOUR_MS,
    sealableFromEntry: (entry, payload) => ({ name: entry.name, snapshot: payload }),
    sealableFromDraft: (draft) => ({ name: draft.name, snapshot: draft.snapshot }),
    exportSealed: (sealable, fingerprints): Promise<Fields> => {
      world.exported.push({ sealable, fingerprints })
      return Promise.resolve(world.sharing.exportAnswer)
    },
    importSealed: () => Promise.resolve(world.sharing.importAnswer),
    importSealedFrom: () => Promise.resolve(world.sharing.importAnswer)
  }
}

// The vault store over a main that seals for real under its own key.
export function openVaultWorld(): VaultWorld {
  const key = randomBytes(32)
  const registered: unknown[][] = []
  const recorded: Pick<VaultWorld, 'exported' | 'sharing'> = {
    exported: [],
    sharing: { exportAnswer: { ok: true, path: '/out.diffbro' }, importAnswer: { ok: false } }
  }
  const pinia = createPinia()
  const store = createVaultStore({
    client: clientUnder(key),
    persistence: { restore: () => null, persist: (): void => undefined },
    desk: {
      registerTags: (tags): string[] => {
        registered.push([...tags])
        return tags.filter((tag) => typeof tag === 'string')
      },
      forgetEntry: (): void => undefined,
      markNewRow: (): void => undefined,
      isVaultUnreadable: (): boolean => false,
      notify: (): void => undefined
    },
    sharing: sharingOf(recorded)
  })(pinia)
  return { pinia, store, key, registered, ...recorded }
}
