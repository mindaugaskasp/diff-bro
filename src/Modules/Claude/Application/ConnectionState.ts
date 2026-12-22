import type { Grant } from '../Domain/Grant/Grant'
import type { Setup } from '../Domain/Setup/Setup'

export interface ConnectionState extends Grant {
  // The vault key could not be read, so nothing can be signed or verified.
  readonly hasKeyError: boolean
  readonly setup: Pick<Setup, 'cli' | 'desktopJson'>
}
