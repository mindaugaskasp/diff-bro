// The one file that knows where main's small startup glue lives: the demo
// pair's channel, presentation mode's full screen, the notice of an updated
// bundle and the packaged smoke report. The suites beside it are frozen
// through the conversion; only these bindings move.
//
// Electron is a recording stand-in, made afresh for each case. The profile and
// the bundle are scratch folders under the OS's temporary directory.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, posix, sep } from 'node:path'
import { vi } from 'vitest'
import type { registerChannels as registerChannelsType } from '../../../src/Shared/Ipc/registerChannels'
import type { Route } from '../../../src/Shared/Ipc/route'
import { type FakeElectronWorld, newElectron } from './fakeElectron'
import {
  type Listener,
  type PageFake,
  type WindowFake,
  emit,
  openWindow,
  pageOf
} from './fakeWindow'

// Electron's ipcMain as the smoke report reads it: the invoke handlers by
// channel, under Electron's private name, and listeners that fire once.
interface IpcFake {
  readonly handlers: Map<string, Listener>
  readonly listeners: Map<string, Listener[]>
  ['_invokeHandlers']: unknown
  ['handle'](channel: string, listener: Listener): void
  on(channel: string, listener: Listener): void
  once(channel: string, listener: Listener): void
}

interface Held {
  electron: FakeElectronWorld
  ipc: IpcFake
  readonly written: string[]
  readonly scratch: string[]
  readonly restores: (() => void)[]
}

const ipcOf = (): IpcFake => {
  const handlers = new Map<string, Listener>()
  return {
    handlers,
    listeners: new Map(),
    ['_invokeHandlers']: handlers,
    ['handle'](channel, listener): void {
      this.handlers.set(channel, listener)
    },
    on(channel, listener): void {
      this.listeners.set(channel, [...(this.listeners.get(channel) ?? []), listener])
    },
    once(channel, listener): void {
      const runOnce = (...given: readonly unknown[]): unknown => {
        this.listeners.set(
          channel,
          (this.listeners.get(channel) ?? []).filter((kept) => kept !== runOnce)
        )
        return listener(...given)
      }
      this.on(channel, runOnce)
    }
  }
}

const held: Held = {
  electron: newElectron(true),
  ipc: ipcOf(),
  written: [],
  scratch: [],
  restores: []
}

const electronOf = (key: string | symbol): unknown => {
  if (key === 'ipcMain') return held.ipc
  return typeof key === 'string' ? held.electron.module[key] : undefined
}

vi.mock(
  'electron',
  () =>
    new Proxy(
      {},
      {
        get: (_target, key): unknown => electronOf(key),
        ['has']: (_target, key): boolean => electronOf(key) !== undefined
      }
    )
)

interface Glue {
  readonly registerDemoIpc: () => void
  readonly registerPresentationIpc: () => void
  readonly watchForBundleUpdate: () => void
  readonly reportWhenSmokeTested: () => void
}

type Listen = (event: unknown, request: unknown) => Promise<unknown>
type Registrar = typeof registerChannelsType

// The channels answer a Result now; the suites read each answer as it was.
const legacyAnswerOf = (answer: unknown): unknown => (answer as { ['value']?: unknown }).value

// The channels as main registers them, on the stand-in ipcMain.
function registerRoutes(registerChannels: Registrar, routes: readonly Route[]): void {
  const host = {
    listen: (name: string, listener: Listen): void => {
      held.ipc.handle(name, async (event: unknown, request: unknown) =>
        legacyAnswerOf(await listener(event, request))
      )
    }
  }
  registerChannels(host, routes, () => undefined)
}

async function loadGlue(): Promise<Glue> {
  const { onboardingRoutes } = await import('../../../src/Modules/Onboarding/index')
  const { presentationRoutes } = await import('../../../src/Modules/Presentation/index')
  const { presentationPortsOf } =
    await import('../../../src/App/MainProcess/Presentation/presentationPortsOf')
  const { registerChannels } = await import('../../../src/Shared/Ipc/registerChannels')
  const demoRoutes = onboardingRoutes()
  const fullScreenRoutes = presentationRoutes(presentationPortsOf())
  const { watchForBundleUpdate } =
    await import('../../../src/App/MainProcess/BundleUpdate/watchForBundleUpdate')
  const smoke = await import('../../../src/App/MainProcess/Boot/reportWhenSmokeTested')
  const { invokeHandlerNames } =
    await import('../../../src/App/MainProcess/Boot/invokeHandlerNames')
  return {
    // Main now registers the channels with every other module's.
    registerDemoIpc: (): void => {
      registerRoutes(registerChannels, demoRoutes)
    },
    registerPresentationIpc: (): void => {
      registerRoutes(registerChannels, fullScreenRoutes)
    },
    watchForBundleUpdate,
    // Main's IPC adapter now lends the renderer's first word and the handlers.
    reportWhenSmokeTested: (): void => {
      smoke.reportWhenSmokeTested(
        (listener) => {
          held.ipc.once('cli:ready', listener)
        },
        () => invokeHandlerNames(held.ipc)
      )
    }
  }
}

function stubRunning(name: 'platform' | 'execPath', given: string): void {
  const original = Object.getOwnPropertyDescriptor(process, name)
  Object.defineProperty(process, name, { ['value']: given, configurable: true, writable: true })
  held.restores.push(() => {
    if (original) Object.defineProperty(process, name, original)
  })
}

function captureStdout(): void {
  const spy = vi.spyOn(process.stdout, 'write').mockImplementation((text: unknown) => {
    held.written.push(String(text))
    return true
  })
  held.restores.push(() => {
    spy.mockRestore()
  })
}

export interface Launch {
  readonly platform?: string
  readonly isPackaged?: boolean
  // DIFFBRO_SMOKE as the packaged smoke script sets it, or unset.
  readonly smoke?: string | undefined
  // Where the log is pointed, written to the profile's pointer file.
  readonly pointedLogFolder?: string
}

export interface Startup extends Glue {
  readonly electron: FakeElectronWorld
  readonly ipc: IpcFake
  // The profile folder, Electron's userData.
  readonly profile: string
  // The app bundle's Info.plist, beside the executable's MacOS folder.
  readonly plist: string
  // A page with no window round it, to ask from.
  readonly page: PageFake
  // What was written to stdout, line by line.
  readonly written: string[]
}

function newScratch(): string {
  const folder = mkdtempSync(join(tmpdir(), 'diffbro-startup-'))
  held.scratch.push(folder)
  return folder
}

// A bundle on disk whose executable is the running one.
function newBundle(): string {
  const contents = join(newScratch(), 'Diff Bro.app', 'Contents')
  mkdirSync(join(contents, 'MacOS'), { recursive: true })
  // As macOS reports it, with forward slashes, also on the Windows runner.
  stubRunning('execPath', join(contents, 'MacOS', 'Diff Bro').split(sep).join(posix.sep))
  return join(contents, 'Info.plist')
}

function newProfile(launch: Launch): string {
  const profile = newScratch()
  held.electron.app.folders.set('userData', profile)
  held.electron.app.folders.set('logs', join(profile, 'Logs'))
  if (launch.pointedLogFolder !== undefined) {
    writeFileSync(
      join(profile, 'log-location.json'),
      JSON.stringify({ dir: launch.pointedLogFolder })
    )
  }
  return profile
}

// A fresh process: the platform, the build and the variables as given, and an
// Electron nothing has asked.
export async function launchStartup(launch: Launch = {}): Promise<Startup> {
  vi.resetModules()
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  vi.stubEnv('DIFFBRO_SMOKE', launch.smoke)
  stubRunning('platform', launch.platform ?? 'darwin')
  held.electron = newElectron(launch.isPackaged ?? true)
  held.ipc = ipcOf()
  held.written.length = 0
  captureStdout()
  const plist = newBundle()
  const profile = newProfile(launch)
  const glue = await loadGlue()
  return {
    ...glue,
    electron: held.electron,
    ipc: held.ipc,
    profile,
    plist,
    page: pageOf(),
    written: held.written
  }
}

export function closeStartup(): void {
  for (const restore of held.restores.splice(0).toReversed()) restore()
  vi.unstubAllEnvs()
  vi.useRealTimers()
  for (const folder of held.scratch.splice(0)) rmSync(folder, { recursive: true, force: true })
}

// ── the channels ─────────────────────────────────────────────────────────────

export async function askFrom(
  sender: PageFake,
  startup: Startup,
  ...[channel, ...given]: [string, ...unknown[]]
): Promise<unknown> {
  const listener = startup.ipc.handlers.get(channel)
  if (!listener) return Promise.reject(new Error(`nothing answers ${channel}`))
  return Promise.resolve(listener({ sender }, ...given))
}

export async function ask(
  startup: Startup,
  ...[channel, ...given]: [string, ...unknown[]]
): Promise<unknown> {
  return askFrom(startup.page, startup, channel, ...given)
}

// ── the windows ──────────────────────────────────────────────────────────────

// A window that goes in and out of full screen as asked; its steps record
// each `setFullScreen <flag>`.
export function openFullScreenable(isFullScreen: boolean): WindowFake {
  const made = openWindow({})
  const state = { isFullScreen }
  Object.assign(made, {
    setFullScreen(isWanted: boolean): void {
      made.steps.push(`setFullScreen ${String(isWanted)}`)
      state.isFullScreen = isWanted
    },
    isFullScreen: (): boolean => state.isFullScreen
  })
  return made
}

// The app comes to the front, as a window of it gains focus.
export function focusApp(startup: Startup): void {
  emit(startup.electron.app, 'browser-window-focus')
}

// The renderer says it is listening.
export function rendererReady(startup: Startup): void {
  for (const listener of startup.ipc.listeners.get('cli:ready') ?? []) {
    listener({ sender: startup.page })
  }
}

export function elapse(milliseconds: number): void {
  vi.advanceTimersByTime(milliseconds)
}

// The bundle's Info.plist, as `brew upgrade` leaves it.
export function putBundleVersion(startup: Startup, version: string): void {
  writeFileSync(
    startup.plist,
    `<plist version="1.0"><dict><key>CFBundleShortVersionString</key><string>${version}</string></dict></plist>`
  )
}

export function removeBundleVersion(startup: Startup): void {
  rmSync(startup.plist, { force: true })
}

// An answer read as a list of fields: the demo pair's sides.
export const sidesOf = (answer: unknown): Record<string, unknown>[] =>
  answer as Record<string, unknown>[]

// Electron keeps its invoke handlers in something other than a map.
export function keepHandlersOutsideMap(): void {
  Reflect.set(held.ipc, '_invokeHandlers', { ['lan:state']: (): undefined => undefined })
}

// What each window was sent on a channel, window by window.
export const sentOn = (made: WindowFake, channel: string): unknown[] =>
  made.webContents.messages.filter(([name]) => name === channel).map(([, ...given]) => given)
