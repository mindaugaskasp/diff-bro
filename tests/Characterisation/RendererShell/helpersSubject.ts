// The one file that knows where the renderer's small helpers live: the prop
// shape checks, the platform's key labels and the stored files. The suites
// beside it are frozen through the conversion; only these bindings move.
import { vi } from 'vitest'
import * as props from '../../../src/renderer/src/utils/props.js'
import * as persist from '../../../src/renderer/src/persist.js'

type Check = (candidate: unknown) => boolean
type Loose = (...given: readonly unknown[]) => unknown
const run = (rule: unknown, ...given: readonly unknown[]): never =>
  (rule as Loose)(...given) as never

export const shapeCheck = (...keys: readonly string[]): Check => run(props.shaped, ...keys)
export const arrayOfShape = (...keys: readonly string[]): Check => run(props.arrayOfShape, ...keys)

export interface PlatformKeys {
  readonly isMac: boolean
  readonly isWindows: boolean
  readonly modifier: string
  readonly platformId: string
}

// A fresh renderer on a machine that reports this platform.
export async function keysOn(platform: string): Promise<PlatformKeys> {
  Object.defineProperty(navigator, 'platform', { value: platform, configurable: true })
  vi.resetModules()
  const keys = (await import('../../../src/renderer/src/keys.js')) as unknown as {
    isMac: boolean
    isWindows: boolean
    MOD: string
    platformId: string
  }
  return {
    isMac: keys.isMac,
    isWindows: keys.isWindows,
    modifier: keys.MOD,
    platformId: keys.platformId
  }
}

export function restorePlatform(): void {
  Reflect.deleteProperty(navigator, 'platform')
}

export const storedText = (name: string): string | null => run(persist.loadPersisted, name)
export const storeText = (name: string, contents: string): void =>
  run(persist.savePersisted, name, contents)
export const holdWrites = (names: readonly string[]): void => run(persist.holdPersisted, names)
export const releaseWrites = (isCommitted: boolean): void =>
  run(persist.releasePersisted, isCommitted)
export const storedJson = (name: string, fallback?: object): unknown =>
  fallback === undefined
    ? run(persist.loadPersistedJson, name)
    : run(persist.loadPersistedJson, name, fallback)
