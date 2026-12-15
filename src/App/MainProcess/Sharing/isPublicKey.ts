import { z } from '../../../Shared/Kernel/z'
import type { SHARING } from './sharing'

type PublicKey = Parameters<(typeof SHARING)['storeTrusted']>[0]

const PublicKeySchema = z.looseObject({ sign: z.string(), box: z.string() })

// Whether legacy main handed over the two public halves Sharing trusts a key by.
export function isPublicKey(found: unknown): found is PublicKey {
  return PublicKeySchema.safeParse(found).success
}
