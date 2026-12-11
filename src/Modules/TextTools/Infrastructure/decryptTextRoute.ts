import { type Route, route } from '../../../Shared/Ipc/route'
import { ok } from '../../../Shared/Kernel/ok'
import type { TextCryptService } from '../Application/TextCryptService'
import { decryptTextChannel } from '../Contract/DecryptTextChannel'

// A refusal leaves the service as a TextCryptError, which the registrar answers
// with as an err of its code.
export function decryptTextRoute(crypt: TextCryptService): Route {
  return route(decryptTextChannel, async ({ blob, passphrase }) =>
    ok({ plaintext: await crypt.decrypt(blob, passphrase) })
  )
}
