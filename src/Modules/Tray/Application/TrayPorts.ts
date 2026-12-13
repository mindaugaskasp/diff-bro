import type { Result } from '../../../Shared/Kernel/Result'

// The tray and the login item as the platform holds them.
export interface TrayPorts {
  readonly hasTray: () => boolean
  readonly isStartingAtLogin: () => boolean
  // Whether the OS took it, or unsupported where there is no tray.
  readonly setStartAtLogin: (isOn: boolean) => Result<boolean, 'unsupported'>
}
