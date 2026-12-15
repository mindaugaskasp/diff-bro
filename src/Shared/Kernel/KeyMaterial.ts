import type { Brand } from './Brand'

// Hard rule 4: no schema can produce this type, so no channel can carry it.
export type KeyMaterial = Brand<Uint8Array, 'KeyMaterial'>
