import type { AnchorBox } from '../Menu/AnchorBox'

// A tag asked to be managed, and where on screen it was asked from.
export interface TagManaging {
  readonly path: string
  readonly anchor: AnchorBox
}
