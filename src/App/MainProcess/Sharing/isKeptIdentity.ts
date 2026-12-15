import { z } from '../../../Shared/Kernel/z'
import type { SHARING } from './sharing'

type KeptIdentity = Parameters<(typeof SHARING)['sealAndWrite']>[0]['identity']

const HalfSchema = z.looseObject({ sign: z.string(), box: z.string() })

const KeptIdentitySchema = z.looseObject({
  priv: HalfSchema,
  pub: HalfSchema.extend({ format: z.string(), fingerprint: z.string() })
})

// Whether what legacy main handed over is the identity Sharing keeps.
export function isKeptIdentity(found: unknown): found is KeptIdentity {
  return KeptIdentitySchema.safeParse(found).success
}
