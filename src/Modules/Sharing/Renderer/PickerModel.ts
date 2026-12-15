import type { ComputedRef, Ref } from 'vue'
import type { Recipient } from './Recipient'

export interface KeyReactions {
  readonly onSubmit?: (() => void) | undefined
  readonly onClose?: (() => void) | undefined
}

// The recipient picker's state. A filter may never hide a selection: what is
// picked survives every query, and only what is visible narrows.
export interface PickerModel {
  readonly query: Ref<string>
  readonly isEmailOnly: Ref<boolean>
  // Fingerprints, in the order they were picked.
  readonly selected: Ref<string[]>
  readonly activeIndex: Ref<number>
  readonly visible: ComputedRef<Recipient[]>
  // Read off every key, never off the filtered rows.
  readonly picked: ComputedRef<Recipient[]>
  readonly total: ComputedRef<number>
  readonly isFiltered: ComputedRef<boolean>
  readonly canSubmit: ComputedRef<boolean>
  readonly hasEveryEmail: ComputedRef<boolean>
  toggle(fingerprint: string | null | undefined): void
  setQuery(next: unknown): void
  setEmailOnly(next: unknown): void
  move(delta: number): void
  // Drops what is picked of keys that are gone, and picks the one just added.
  reconcile(preferred?: string | null): void
  // Whether the key was consumed, so the caller knows to stop it there.
  isKeyConsumed(event: { readonly key: string }, reactions?: KeyReactions): boolean
}
