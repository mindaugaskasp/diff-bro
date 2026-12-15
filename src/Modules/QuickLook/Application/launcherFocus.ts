// How long the main window stays out of reach of the focus after the
// launcher hides.
const REFOCUS_MS = 300

interface LauncherWindow {
  hide: () => void
}

interface MainWindow {
  setFocusable: (isFocusable: boolean) => void
  isVisible: () => boolean
  isMinimized: () => boolean
  isDestroyed: () => boolean
  isFocused: () => boolean
}

interface Hiding {
  readonly launcher: LauncherWindow | null
  readonly main: MainWindow | null
  readonly platform: string
}

const held: { isCapturing: boolean; refocus: ReturnType<typeof setTimeout> | null } = {
  isCapturing: false,
  refocus: null
}

function endPark(): void {
  if (held.refocus !== null) clearTimeout(held.refocus)
  held.refocus = null
}

// A main window that already has the focus was just clicked: parking it
// would take the keyboard from it.
const isParkable = (main: MainWindow | null): main is MainWindow =>
  main !== null && main.isVisible() && !main.isMinimized() && !main.isFocused()

// The policy of focus round the launcher: what silences the global
// shortcut, and how hiding the launcher on macOS is kept from dragging
// the main window to the front.
export const launcherFocus = {
  // The one thing the shortcut must not interrupt is the field of the
  // settings that captures a new one.
  isCapturing: (): boolean => held.isCapturing,
  // Main owns how long this lasts: a window closed while capturing never
  // says it stopped, and the shortcut would stay dead for the session.
  arm(stated: unknown, onGone: (forget: () => void) => void): void {
    held.isCapturing = stated === true
    if (held.isCapturing) {
      onGone(() => {
        held.isCapturing = false
      })
    }
  },
  // The park below is a state with a timer, so whatever wants to focus
  // the main window ends it first: focusing a window that cannot take
  // the focus does nothing and says nothing.
  allowMainFocus(main: Pick<MainWindow, 'setFocusable' | 'isDestroyed'> | null): void {
    endPark()
    if (main && !main.isDestroyed()) main.setFocusable(true)
  },
  // Hiding the launcher while the app is in front raises the app's next
  // window. The main window is made unable to take the focus for a
  // moment, so the system hands the front to the app before.
  hide({ launcher, main, platform }: Hiding): void {
    const parked = platform === 'darwin' && isParkable(main) ? main : null
    parked?.setFocusable(false)
    launcher?.hide()
    if (!parked) return
    endPark()
    held.refocus = setTimeout(() => {
      held.refocus = null
      if (!parked.isDestroyed()) parked.setFocusable(true)
    }, REFOCUS_MS)
  }
}
