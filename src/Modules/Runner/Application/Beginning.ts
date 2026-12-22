import type { Spawning } from './Ports/Spawning'

export interface Beginning extends Spawning {
  // The window that asked, and the tab it asked from.
  readonly owner: number | undefined
  readonly key: string
}
