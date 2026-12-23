import { defineChannel } from '../../../Shared/Ipc/defineChannel'
import { resultSchema } from '../../../Shared/Ipc/resultSchema'
import { isJsonWithin } from '../../../Shared/Kernel/isJsonWithin'
import { isTextWithin } from '../../../Shared/Kernel/isTextWithin'
import { z } from '../../../Shared/Kernel/z'
import { MAX_KEY_CHARS } from '../Domain/PublicKey/maxKeyChars'

// Well past MAX_KEY_NAME, so a name that is only too long is still told so.
const MAX_LABEL_CHARS = 256

// The fingerprint is recomputed in main from the key material, and the
// person is asked there before the key is stored. A key that is no key and a
// name that is none are the service's to answer.
export const trustKeyChannel = defineChannel({
  name: 'share:addTrustedKeyNamed',
  method: 'trustKey',
  request: z.object({
    key: z
      .unknown()
      .refine((key) => isJsonWithin(key, MAX_KEY_CHARS))
      .optional(),
    label: z
      .unknown()
      .refine((label) => isTextWithin(label, MAX_LABEL_CHARS))
      .optional()
  }),
  response: resultSchema(
    z.object({ label: z.string(), fingerprint: z.string(), vouchedBy: z.string().nullable() }),
    z.string()
  )
})
