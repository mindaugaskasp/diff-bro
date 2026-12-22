import type { AppMenuEntry } from './AppMenuEntry'

export interface AppMenuSection {
  readonly id: string
  readonly label: string
  readonly items: readonly AppMenuEntry[]
}
