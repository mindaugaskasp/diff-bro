import { decryptTextChannel } from '../../Modules/TextTools/Contract/DecryptTextChannel'
import { decryptTextRawChannel } from '../../Modules/TextTools/Contract/DecryptTextRawChannel'
import { encryptTextChannel } from '../../Modules/TextTools/Contract/EncryptTextChannel'
import { hashFileChannel } from '../../Modules/TextTools/Contract/HashFileChannel'
import { hashTextChannel } from '../../Modules/TextTools/Contract/HashTextChannel'

export const CHANNELS = [
  hashTextChannel,
  hashFileChannel,
  encryptTextChannel,
  decryptTextChannel,
  decryptTextRawChannel
] as const
