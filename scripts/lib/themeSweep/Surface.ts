import type { ElectronApplication, Page } from '@playwright/test'

export type Channel = 'text' | 'border' | 'shadow' | 'outline' | 'step'

export type Probe = readonly [selector: string, floor: number, channel?: Channel, mode?: 'hover']

export interface SweepContext {
  readonly profileDir: string
  readonly app: ElectronApplication
}

export interface Surface {
  readonly name: string
  readonly window?: 'launcher'
  readonly open: (page: Page, context: SweepContext) => Promise<unknown>
  readonly close: (page: Page) => Promise<unknown>
  readonly probes: Readonly<Record<string, Probe>>
}
