import { z } from '../../../Shared/Kernel/z'
import type { openSealedWith, sealEntry } from '../../../Modules/Sharing/index'

type Signer = Parameters<typeof sealEntry>[1]
type Readers = NonNullable<Parameters<typeof openSealedWith>[1]>
type Signers = Parameters<typeof openSealedWith>[2]

const SignerSchema = z.looseObject({
  priv: z.looseObject({ sign: z.string() }),
  fingerprint: z.string()
})
const ReadersSchema = z.array(
  z.looseObject({
    priv: z.looseObject({ box: z.string() }),
    pub: z.looseObject({ fingerprint: z.string() })
  })
)
const SignersSchema = z.array(z.looseObject({}))

// What legacy main hands the sealer, read as the types Sharing seals and
// opens with. Anything else seals nothing and opens with nobody's key.
export const SEALING_INPUTS = {
  signerOf: (found: unknown): Signer => SignerSchema.parse(found),
  readersOf: (found: unknown): Readers => ReadersSchema.safeParse(found).data ?? [],
  signersOf: (found: unknown): Signers => SignersSchema.safeParse(found).data ?? []
}
