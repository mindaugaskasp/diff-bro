// The one file that knows where the launcher's main side lives: where
// its window goes and how large it is, the display under a point, the
// line it logs, the swap of the global shortcut, and the policy of focus
// around it. The suite beside it is frozen through the conversion; only
// these bindings move.
import { launcherFocus } from '../../../src/Modules/QuickLook/Application/launcherFocus'
import { displayForPoint as ownDisplayFor } from '../../../src/Modules/QuickLook/Domain/displayForPoint'
import { displayIndexForPoint as ownIndexFor } from '../../../src/Modules/QuickLook/Domain/displayIndexForPoint'
import { isMainWindowMissing as ownIsMissing } from '../../../src/Modules/QuickLook/Domain/isMainWindowMissing'
import { launcherDiagnostics as ownDiagnostics } from '../../../src/Modules/QuickLook/Domain/launcherDiagnostics'
import { launcherSize as ownSize } from '../../../src/Modules/QuickLook/Domain/launcherSize'
import { launcherSpaceBehavior as ownSpace } from '../../../src/Modules/QuickLook/Domain/launcherSpaceBehavior'
import { placeWindow as ownPlace } from '../../../src/Modules/QuickLook/Domain/placeWindow'
import { swapShortcut as ownSwap } from '../../../src/Modules/QuickLook/Domain/swapShortcut'
import { storedQuickLookShortcut } from '../../../src/Shared/Kernel/storedQuickLookShortcut'

type Loose = (...given: readonly unknown[]) => unknown
const run = (rule: unknown, ...given: readonly unknown[]): never =>
  (rule as Loose)(...given) as never

export interface Area {
  x: number
  y: number
  width: number
  height: number
}
export interface Size {
  width: number
  height: number
}
export interface Point {
  x: number
  y: number
}
export interface Display {
  bounds: Area
}

// ── the window ───────────────────────────────────────────────────────────────

export const launcherSize = (workArea?: Partial<Size>): Size =>
  workArea ? run(ownSize, workArea) : run(ownSize)
export const placeWindow = (workArea: Area, size: Size): Point => run(ownPlace, workArea, size)
export const displayIndexForPoint = (
  displays: readonly Display[] | null,
  point: Point | null
): number => run(ownIndexFor, displays, point)
export const displayForPoint = (
  displays: readonly Display[] | null,
  point: Point
): Display | null => run(ownDisplayFor, displays, point)
// The app runs with no main window: the launcher, kept warm, is no main.
export const isMainWindowMissing = (
  windows: readonly unknown[] | undefined,
  launcher: unknown
): boolean => run(ownIsMissing, windows, launcher)
export const launcherSpaceBehavior = (platform: string | undefined): object | null =>
  run(ownSpace, platform)

export interface Diagnosed {
  event: 'reveal' | 'hide'
  displays: readonly Display[] | null
  cursor: Point
  main?: {
    ['visible']: boolean
    ['minimized']: boolean
    ['focused']: boolean
    bounds: Area
  } | null
  launcher?: Area | null
}
export const launcherDiagnostics = (seen: Diagnosed): string => run(ownDiagnostics, seen)

// ── the global shortcut ──────────────────────────────────────────────────────

export interface Swap {
  current: string | null
  next: unknown
  // Whether the system took the binding on.
  hasRegistered: (accelerator: string) => boolean
  unregister: (accelerator: string) => void
}
export const swapShortcut = (
  swap: Swap
): { ok: boolean; current: string | null; error?: 'invalid' | 'unavailable' } => run(ownSwap, swap)
// The binding to register, from what the settings file holds.
export const storedShortcut = (settings: unknown, fallback: string): string =>
  storedQuickLookShortcut(
    typeof settings === 'object' && settings !== null
      ? Reflect.get(settings, 'quickLookShortcut')
      : undefined,
    fallback
  )

// ── focus around the launcher ────────────────────────────────────────────────

export interface FakeWindow {
  hide: () => void
  setFocusable: (isFocusable: boolean) => void
  isVisible: () => boolean
  isMinimized: () => boolean
  isDestroyed: () => boolean
}

export const isCapturingShortcut = (): boolean => launcherFocus.isCapturing()
// What the settings' capture field says over IPC, from a window that
// may go away while it is still capturing.
export const sayCapturing = (
  stated: unknown,
  sender: { once: (event: string, gone: () => void) => void }
): void => {
  launcherFocus.arm(stated, (forget) => {
    sender.once('destroyed', forget)
  })
}
export const allowMainFocus = (main: FakeWindow | null): void => {
  launcherFocus.allowMainFocus(main)
}
// The suite's windows predate the focus check; none of them has the focus.
export const hideLauncher = (hiding: {
  launcher: Pick<FakeWindow, 'hide'> | null
  main: FakeWindow | null
  platform: string
}): void => {
  const { main } = hiding
  launcherFocus.hide({
    ...hiding,
    main: main && Object.assign(Object.create(main) as FakeWindow, { isFocused: () => false })
  })
}
