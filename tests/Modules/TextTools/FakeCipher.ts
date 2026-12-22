import type {
  CbcInput,
  TextCipher
} from '../../../src/Modules/TextTools/Application/Ports/TextCipher'
import type { SealedText } from '../../../src/Modules/TextTools/Application/Ports/SealedText'

const utf8 = (text: string): Uint8Array => new TextEncoder().encode(text)
const textOf = (bytes: Uint8Array): string => new TextDecoder().decode(bytes)

// "Seals" by keeping the plaintext and using the key as the tag.
export class FakeCipher implements TextCipher {
  public readonly opened: CbcInput[] = []

  public freshSalt(): Uint8Array {
    return Uint8Array.from([1, 2, 3])
  }

  public seal(key: Uint8Array, plaintext: string): SealedText {
    return { iv: Uint8Array.from([9]), ciphertext: utf8(plaintext), tag: key }
  }

  public open(key: Uint8Array, sealed: SealedText): string {
    if (textOf(sealed.tag) !== textOf(key)) throw new Error('tag mismatch')
    return textOf(sealed.ciphertext)
  }

  public openUnauthenticated(input: CbcInput): string {
    this.opened.push(input)
    if (input.key[0] === 0xff) throw new Error('bad decrypt')
    return `opened ${String(input.ciphertext.length)} bytes`
  }
}
