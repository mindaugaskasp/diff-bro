import type { Persistence } from '../../../Shared/Ports/Persistence'
import { storedJson } from './storedJson'
import { storeText } from './storeText'

export const persistence: Persistence = {
  restore: (name) => storedJson(name),
  persist: (name, state): void => {
    storeText(name, JSON.stringify(state))
  }
}
