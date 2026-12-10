import { z } from '../../../Shared/Kernel/z'

const LONGEST_DIGEST = 128

const HexSchema = z.string().max(LONGEST_DIGEST)

export const DigestsSchema = z.object({
  md5: HexSchema,
  sha1: HexSchema,
  sha256: HexSchema,
  sha512: HexSchema,
  crc32: HexSchema
})
