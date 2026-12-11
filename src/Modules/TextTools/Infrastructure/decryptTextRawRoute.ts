import { type Route, route } from '../../../Shared/Ipc/route'
import { ok } from '../../../Shared/Kernel/ok'
import type { TextCryptService } from '../Application/TextCryptService'
import { decryptTextRawChannel } from '../Contract/DecryptTextRawChannel'

export function decryptTextRawRoute(crypt: TextCryptService): Route {
  return route(decryptTextRawChannel, (request) => ok({ plaintext: crypt.decryptRaw(request) }))
}
