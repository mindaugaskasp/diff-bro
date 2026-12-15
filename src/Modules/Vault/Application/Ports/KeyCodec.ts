import type { KeyMaterial } from '../../../../Shared/Kernel/KeyMaterial'

// The key as fresh random bytes, and as the text a key file holds.
export interface KeyCodec {
  fresh(): KeyMaterial
  text(key: KeyMaterial): string
  fromText(text: string): KeyMaterial
  utf8(bytes: Uint8Array): string
  utf8Bytes(text: string): Uint8Array
}
