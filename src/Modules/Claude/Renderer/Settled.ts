// A proposal that was accepted or discarded, until that can no longer be undone.
export interface Settled {
  readonly id: string
  readonly name: string
  readonly kind?: string
  readonly savedId?: string
}
