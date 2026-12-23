import { isTextWithin } from '../../../Shared/Kernel/isTextWithin'
import { z } from '../../../Shared/Kernel/z'

const MAX_PASSPHRASE_CHARS = 4096

// What is no text is the service's to answer as a bad request.
export const passphraseField = z
  .unknown()
  .refine((given) => isTextWithin(given, MAX_PASSPHRASE_CHARS))
  .optional()
