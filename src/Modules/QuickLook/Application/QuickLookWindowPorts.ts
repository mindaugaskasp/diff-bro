import type { Result } from '../../../Shared/Kernel/Result'
import type { Size } from '../Domain/Geometry'

// The launcher's window and its global shortcut, as the platform keeps them.
export interface QuickLookWindowPorts {
  readonly toggle: () => void
  readonly hide: () => void
  readonly bindShortcut: (accelerator: unknown) => Result<null, 'invalid' | 'unavailable'>
  readonly openInMain: (chosen: unknown) => void
  readonly fit: (size: Size) => void
  readonly letPointerThrough: (isLetThrough: boolean) => void
}
