import { type Route, route } from '../../../Shared/Ipc/route'
import { ok } from '../../../Shared/Kernel/ok'
import type { TextCryptService } from '../Application/TextCryptService'
import { encryptTextChannel } from '../Contract/EncryptTextChannel'

export function encryptTextRoute(crypt: TextCryptService): Route {
  return route(encryptTextChannel, async ({ plaintext, passphrase }) =>
    ok({ blob: await crypt.encrypt(plaintext, passphrase) })
  )
}
