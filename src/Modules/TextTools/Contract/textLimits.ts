const MEBIBYTE = 1024 * 1024

// What a request may carry. A blob is Base64 of JSON of Base64, so it runs to
// about twice its plaintext.
export const TEXT_LIMITS = {
  text: 16 * MEBIBYTE,
  blob: 32 * MEBIBYTE,
  passphrase: 4096,
  keyMaterial: 256
} as const
