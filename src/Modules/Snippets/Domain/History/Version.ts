// A superseded box: the binding holds only what never changes, so old
// ciphertext stays openable without the text being handled again.
export interface Version {
  readonly savedAt: number
  readonly iv: string
  readonly ['data']: string
}
