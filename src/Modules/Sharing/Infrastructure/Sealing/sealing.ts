import type { Sealing } from '../../Application/Ports/Sealing'
import { openSealedWith } from './openSealedWith'
import { sealEntry } from './sealEntry'
import { shareFilename } from './shareFilename'

export const sealing: Sealing = {
  sealEntry,
  shareFilename: (file) => shareFilename({ ciphertext: Reflect.get(Object(file), 'ciphertext') }),
  openSealedWith: (file, identities, trusted) => openSealedWith(file, identities, trusted)
}
