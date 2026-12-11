import type { Persistence } from '../../Shared/Ports/Persistence'
import { loadPersistedJson, savePersisted } from '../../renderer/src/persist.js'

export const persistence: Persistence = {
  restore: (name) => loadPersistedJson(name),
  persist: (name, state): void => {
    savePersisted(name, JSON.stringify(state))
  }
}
