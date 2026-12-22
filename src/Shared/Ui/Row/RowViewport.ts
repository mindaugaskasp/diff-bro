import type { Ref, ShallowRef } from 'vue'

// What every list in one scrolling box shares: where the box stands, how
// tall a row is and how wide the lists are.
export interface RowViewport {
  // Null until the box is measured; a new one at every scroll and resize.
  readonly frame: Readonly<ShallowRef<{ readonly top: number; readonly height: number } | null>>
  readonly rowHeight: Readonly<Ref<number>>
  readonly width: Readonly<Ref<number>>
}
