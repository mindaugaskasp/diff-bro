import type { Rectangle } from 'electron'

// A window as the shell asks it, by the members used: a window Electron
// lists is not one this code constructed, so it is read through this.
export interface AppWindow {
  readonly webContents: {
    send(channel: string, ...sent: unknown[]): void
    isLoading(): boolean
    once(event: 'did-finish-load', listener: () => void): unknown
  }
  isMinimized(): boolean
  restore(): void
  show(): void
  focus(): void
  isVisible(): boolean
  isFocused(): boolean
  isDestroyed(): boolean
  ['getBounds'](): Rectangle
  setFocusable(isFocusable: boolean): void
}
