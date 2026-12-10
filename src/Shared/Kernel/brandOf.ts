import type { Brand } from './Brand'

export function brandOf<TBase, TName extends string>(raw: TBase): Brand<TBase, TName> {
  return raw as Brand<TBase, TName>
}
