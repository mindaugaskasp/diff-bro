// The one file that knows where the renderer's small helpers live: the prop
// shape checks, the platform's key labels and the stored files. The suites
// beside it are frozen through the conversion; only these bindings move.
import { vi } from 'vitest'
import { shapeCheck as ownShapeCheck } from '../../../src/Shared/Ui/Prop/shapeCheck'
import { arrayOfShape as ownArrayOfShape } from '../../../src/Shared/Ui/Prop/arrayOfShape'
import { storedText as ownStoredText } from '../../../src/App/RendererProcess/Persistence/storedText'
import { storeText as ownStoreText } from '../../../src/App/RendererProcess/Persistence/storeText'
import { holdWrites as ownHoldWrites } from '../../../src/App/RendererProcess/Persistence/holdWrites'
import { releaseWrites as ownReleaseWrites } from '../../../src/App/RendererProcess/Persistence/releaseWrites'
import { storedJson as ownStoredJson } from '../../../src/App/RendererProcess/Persistence/storedJson'

type Check = (candidate: unknown) => boolean

export const shapeCheck = (...keys: readonly string[]): Check => ownShapeCheck(...keys)
export const arrayOfShape = (...keys: readonly string[]): Check => ownArrayOfShape(...keys)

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
  const [mac, windows, modifier, id] = await Promise.all([
    import('../../../src/Shared/Ui/Keyboard/isMac'),
    import('../../../src/Shared/Ui/Keyboard/isWindows'),
    import('../../../src/Shared/Ui/Keyboard/mod'),
    import('../../../src/Shared/Ui/Keyboard/platformId')
  ])
  return {
    isMac: mac.isMac,
    isWindows: windows.isWindows,
    modifier: modifier.MOD,
    platformId: id.platformId
  }
}

export function restorePlatform(): void {
  Reflect.deleteProperty(navigator, 'platform')
}

export const storedText = (name: string): string | null => ownStoredText(name)
export const storeText = (name: string, contents: string): void => {
  ownStoreText(name, contents)
}
export const holdWrites = (names: readonly string[]): void => {
  ownHoldWrites(names)
}
export const releaseWrites = (isCommitted: boolean): void => {
  ownReleaseWrites(isCommitted)
}
export const storedJson = (name: string, fallback?: object): unknown =>
  fallback === undefined ? ownStoredJson(name) : ownStoredJson(name, fallback)
