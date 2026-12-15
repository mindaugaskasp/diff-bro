// What is kept in place of a text: the nonce, and the ciphertext with its tag
// after it. The names are the file format's, so they stay as they are.
export interface Box {
  readonly iv: string
  readonly ['data']: string
}
