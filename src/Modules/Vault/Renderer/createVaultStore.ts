import { defineStore } from 'pinia'
import { savedDiffsFrom } from '../Domain/savedDiffsFrom'
import { editActions } from './editActions'
import { bundleActions } from './bundleActions'
import { groupActions } from './groupActions'
import { sealActions } from './sealActions'
import { shareActions } from './shareActions'
import { untitledDiff } from './untitledDiff'
import type { VaultState, VaultStoreDefinition } from './VaultStore'
import type { VaultStorePorts } from './VaultStorePorts'

// The saved diffs. Their content is sealed and opened in main; only name,
// tags and times are plain here, and the key never reaches the window.
export function createVaultStore(ports: VaultStorePorts): VaultStoreDefinition {
  return defineStore('vault', {
    state: (): VaultState => ({
      entries: savedDiffsFrom(ports.persistence.restore('vault'), untitledDiff()),
      now: Date.now(),
      pendingDelete: null,
      pendingRetag: null,
      keyError: null
    }),
    actions: {
      ...groupActions(ports),
      ...sealActions(ports),
      ...editActions(ports),
      ...shareActions(ports),
      ...bundleActions()
    }
  })
}
