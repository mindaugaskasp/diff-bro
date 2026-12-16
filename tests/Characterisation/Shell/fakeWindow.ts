// Electron's window and its page. Their methods read `this`, so one called
// off its object fails the way the real one does.
export type Fields = Readonly<Record<string, unknown>>
export type Listener = (...given: readonly unknown[]) => unknown

// What a window was made with, under Electron's own names.
export interface WindowOptions {
  readonly webPreferences?: unknown
  readonly [option: string]: unknown
}

interface Bounds {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

// Anything that keeps listeners by channel: a window or its page.
export interface Emitter {
  readonly listeners: Map<string, Listener[]>
}

export interface PageFake {
  readonly listeners: Map<string, Listener[]>
  readonly sent: string[]
  // Each message sent to the page, its channel first.
  readonly messages: unknown[][]
  opener: Listener | null
  devToolsToggles: number
  isBusy: boolean
  on(channel: string, listener: Listener): PageFake
  once(channel: string, listener: Listener): PageFake
  send(channel: string, ...given: readonly unknown[]): void
  setWindowOpenHandler(opener: Listener): void
  setVisualZoomLevelLimits(): void
  setZoomFactor(): void
  isLoading(): boolean
  toggleDevTools(): void
}

export interface WindowFake {
  readonly options: WindowOptions
  readonly webContents: PageFake
  readonly listeners: Map<string, Listener[]>
  readonly calls: string[]
  // What was asked of the window, in order, with what it was given.
  readonly steps: string[]
  bounds: Bounds
  loadedUrl: string | null
  loadedFile: string | null
  isShown: boolean
  isFocusable: boolean
  on(channel: string, listener: Listener): WindowFake
  once(channel: string, listener: Listener): WindowFake
  loadURL(url: string): Promise<void>
  loadFile(path: string, options?: { readonly hash?: string }): Promise<void>
  show(): void
  hide(): void
  destroy(): void
  focus(): void
  maximize(): void
  minimize(): void
  restore(): void
  setFullScreen(): void
  setFocusable(isFocusable: boolean): void
  setMenuBarVisibility(): void
  setResizable(): void
  setAlwaysOnTop(): void
  setVisibleOnAllWorkspaces(): void
  setIgnoreMouseEvents(): void
  setBounds(bounds: Bounds): void
  ['getBounds'](): Bounds
  ['getNormalBounds'](): Bounds
  isVisible(): boolean
  isDestroyed(): boolean
  isFocused(): boolean
  isMinimized(): boolean
  isMaximized(): boolean
  isFullScreen(): boolean
}

const registry: {
  readonly opened: WindowFake[]
  focused: WindowFake | null
  // What a page does when main tells it something, by channel.
  readonly answers: Map<string, () => void>
} = {
  opened: [],
  focused: null,
  answers: new Map()
}

function addListener(
  listeners: Map<string, Listener[]>,
  channel: string,
  listener: Listener
): void {
  listeners.set(channel, [...(listeners.get(channel) ?? []), listener])
}

export function emit(emitter: Emitter, channel: string, ...given: readonly unknown[]): void {
  for (const listener of emitter.listeners.get(channel) ?? []) listener(...given)
}

export function pageOf(): PageFake {
  return {
    listeners: new Map(),
    sent: [],
    messages: [],
    opener: null,
    devToolsToggles: 0,
    isBusy: false,
    on(channel, listener): PageFake {
      addListener(this.listeners, channel, listener)
      return this
    },
    once(channel, listener): PageFake {
      return this.on(channel, listener)
    },
    send(channel, ...given): void {
      this.sent.push(channel)
      this.messages.push([channel, ...given])
      registry.answers.get(channel)?.()
    },
    setWindowOpenHandler(opener): void {
      this.opener = opener
    },
    setVisualZoomLevelLimits(): void {
      this.sent.push('zoom limits')
    },
    setZoomFactor(): void {
      this.sent.push('zoom factor')
    },
    isLoading(): boolean {
      return this.isBusy
    },
    toggleDevTools(): void {
      this.devToolsToggles += 1
    }
  }
}

const stepOf = (name: string, given: readonly unknown[]): string =>
  [name, ...given.map((part) => JSON.stringify(part))].join(' ')

function recorder(name: string): (this: WindowFake, ...given: readonly unknown[]) => void {
  return function record(this: WindowFake, ...given: readonly unknown[]): void {
    this.calls.push(name)
    this.steps.push(stepOf(name, given))
  }
}

function windowOf(options: WindowOptions): WindowFake {
  return {
    options,
    webContents: pageOf(),
    listeners: new Map(),
    calls: [],
    steps: [],
    bounds: { x: 0, y: 0, width: 800, height: 600 },
    loadedUrl: null,
    loadedFile: null,
    isShown: false,
    isFocusable: true,
    on(channel, listener): WindowFake {
      addListener(this.listeners, channel, listener)
      return this
    },
    once(channel, listener): WindowFake {
      return this.on(channel, listener)
    },
    async loadURL(url): Promise<void> {
      this.loadedUrl = url
      return Promise.resolve()
    },
    async loadFile(path, loading): Promise<void> {
      this.loadedFile = loading?.hash === undefined ? path : `${path}#${loading.hash}`
      return Promise.resolve()
    },
    show(): void {
      this.isShown = true
      this.steps.push('show')
    },
    hide(): void {
      this.isShown = false
      this.steps.push('hide')
    },
    focus(): void {
      registry.focused = this
      this.steps.push('focus')
    },
    destroy: recorder('destroy'),
    maximize: recorder('maximize'),
    minimize: recorder('minimize'),
    restore: recorder('restore'),
    setFullScreen: recorder('setFullScreen'),
    setFocusable(isFocusable): void {
      this.isFocusable = isFocusable
      this.steps.push(stepOf('setFocusable', [isFocusable]))
    },
    setMenuBarVisibility: recorder('setMenuBarVisibility'),
    setResizable: recorder('setResizable'),
    setAlwaysOnTop: recorder('setAlwaysOnTop'),
    setVisibleOnAllWorkspaces: recorder('setVisibleOnAllWorkspaces'),
    setIgnoreMouseEvents: recorder('setIgnoreMouseEvents'),
    setBounds(bounds): void {
      this.bounds = bounds
      this.steps.push(stepOf('setBounds', [bounds]))
    },
    ['getBounds'](): Bounds {
      return this.bounds
    },
    ['getNormalBounds'](): Bounds {
      return this.bounds
    },
    isVisible(): boolean {
      return this.isShown
    },
    isDestroyed(): boolean {
      return this.calls.includes('destroy')
    },
    isFocused(): boolean {
      return registry.focused === this
    },
    isMinimized(): boolean {
      return this.calls.includes('minimize')
    },
    isMaximized(): boolean {
      return this.calls.includes('maximize')
    },
    isFullScreen(): boolean {
      return this.calls.includes('setFullScreen')
    }
  }
}

export function openWindow(options: WindowOptions): WindowFake {
  const made = windowOf(options)
  registry.opened.push(made)
  return made
}

export const openedWindows = (): WindowFake[] => [...registry.opened]

export function answerOnPage(channel: string, answer: () => void): void {
  registry.answers.set(channel, answer)
}

export function forgetWindows(): void {
  registry.opened.length = 0
  registry.focused = null
  registry.answers.clear()
}

// Electron's BrowserWindow: `new` makes a recording window, so it is a
// function that can be constructed, not an arrow.
function constructWindow(options: WindowOptions): WindowFake {
  return openWindow(options)
}

export const browserWindowFake = Object.assign(constructWindow, {
  ['getFocusedWindow']: (): WindowFake | null => registry.focused,
  ['getAllWindows']: openedWindows,
  fromWebContents: (contents: unknown): WindowFake | null =>
    registry.opened.find((opened) => opened.webContents === contents) ?? null
})

export interface NavigationEvent {
  isPrevented: boolean
  preventDefault(): void
}

export function navigationEvent(): NavigationEvent {
  return {
    isPrevented: false,
    preventDefault(): void {
      this.isPrevented = true
    }
  }
}
