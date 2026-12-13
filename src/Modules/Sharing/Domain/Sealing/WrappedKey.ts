// The content key, wrapped for one recipient.
export interface WrappedKey {
  readonly to: string
  readonly salt: string
  readonly iv: string
  readonly tag: string
  readonly key: string
}
