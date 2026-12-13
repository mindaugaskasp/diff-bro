// The one file that knows where the launcher's main side lives: where
// its window goes and how large it is, the display under a point, the
// line it logs, the swap of the global shortcut, and the policy of focus
// around it. The suite beside it is frozen through the conversion; only
// these bindings move.
import { vi } from 'vitest'

type Listener = (event: { sender: unknown }, stated: unknown) => void
const listeners = new Map<string, Listener>()
vi.mock('electron', () => ({
  ipcMain: {
    on: (channel: string, listener: Listener): void => void listeners.set(channel, listener)
  }
}))

const core = await import('../../../src/main/quickLookCore.js')
const focus = await import('../../../src/main/quickLookFocus.js')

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
  workArea ? run(core.launcherSize, workArea) : run(core.launcherSize)
export const placeWindow = (workArea: Area, size: Size): Point =>
  run(core.placeWindow, workArea, size)
export const displayIndexForPoint = (
  displays: readonly Display[] | null,
  point: Point | null
): number => run(core.displayIndexForPoint, displays, point)
export const displayForPoint = (
  displays: readonly Display[] | null,
  point: Point
): Display | null => run(core.displayForPoint, displays, point)
// The app runs with no main window: the launcher, kept warm, is no main.
export const isMainWindowMissing = (
  windows: readonly unknown[] | undefined,
  launcher: unknown
): boolean => run(core.needsMainWindow, windows, launcher)
export const launcherSpaceBehavior = (platform: string | undefined): object | null =>
  run(core.launcherSpaceBehavior, platform)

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
export const launcherDiagnostics = (seen: Diagnosed): string => run(core.launcherDiagnostics, seen)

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
): { ok: boolean; current: string | null; error?: 'invalid' | 'unavailable' } =>
  run(core.swapShortcut, {
    current: swap.current,
    next: swap.next,
    register: swap.hasRegistered,
    unregister: swap.unregister
  })
// The binding to register, from what the settings file holds.
export const storedShortcut = (settings: unknown, fallback: string): string =>
  run(core.storedAccelerator, settings, fallback)

// ── focus around the launcher ────────────────────────────────────────────────

export interface FakeWindow {
  hide: () => void
  setFocusable: (isFocusable: boolean) => void
  isVisible: () => boolean
  isMinimized: () => boolean
  isDestroyed: () => boolean
}

focus.registerQuickLookFocusIpc()

export const isCapturingShortcut = (): boolean => run(focus.isCapturingShortcut)
// What the settings' capture field says over IPC, from a window that
// may go away while it is still capturing.
export const sayCapturing = (
  stated: unknown,
  sender: { once: (event: string, gone: () => void) => void }
): void => {
  listeners.get('quicklook:capturing-shortcut')?.({ sender }, stated)
}
export const allowMainFocus = (main: FakeWindow | null): void => {
  run(focus.allowMainFocus, main)
}
export const hideLauncher = (hiding: {
  launcher: Pick<FakeWindow, 'hide'> | null
  main: FakeWindow | null
  platform: string
}): void => {
  run(focus.hideLauncher, hiding)
}
