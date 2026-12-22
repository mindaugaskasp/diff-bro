import type { Comparable } from '../../Domain/Adapter/Comparable'
import type { LoadedSide } from './LoadedSide'

// What reads a side as the kind of file it is.
export interface AdapterPort {
  // The kind a viewer compares it as, without reading it through.
  kindOf: (file: LoadedSide) => string
  comparableOf: (file: LoadedSide) => Comparable
  isSameContent: (file: LoadedSide, current: LoadedSide) => boolean
}
