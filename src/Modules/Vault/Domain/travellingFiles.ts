import { STORE_NAMES } from './storeNames'

// Every file that makes up this install, moved together when the folder
// changes. The stores are derived, so a new one cannot be kept without also
// travelling. A missing name here is silent loss.
export const TRAVELLING_FILES: readonly string[] = [
  ...STORE_NAMES.map((name) => `${name}.json`),
  'identity.key',
  'identity.pub',
  'trusted-keys.json',
  'vault.key',
  'retired-keys.key'
]
