import { displayIndexForPoint } from './displayIndexForPoint'
import type { Area } from './Area'
import type { Display } from './Display'
import type { Point } from './Point'

interface MainWindow {
  readonly ['visible']: boolean
  readonly ['minimized']: boolean
  readonly ['focused']: boolean
  readonly bounds: Area
}

interface Seen {
  readonly event: 'reveal' | 'hide'
  readonly displays: readonly Display[] | null | undefined
  readonly cursor: Point
  readonly main?: MainWindow | null | undefined
  readonly launcher?: Area | null | undefined
}

const middle = (bounds: Area): Point => ({
  x: bounds.x + bounds.width / 2,
  y: bounds.y + bounds.height / 2
})

function mainParts(seen: Seen): string[] {
  const { main } = seen
  if (!main) return ['main=none']
  return [
    `mainVisible=${String(main.visible)}`,
    `mainMinimized=${String(main.minimized)}`,
    `mainFocused=${String(main.focused)}`,
    `mainDisplay=${String(displayIndexForPoint(seen.displays, middle(main.bounds)))}`
  ]
}

// One line of where the displays and the windows are as the launcher
// shows or hides, for the local log: it catches a summons on one display
// raising the main window on another.
export function launcherDiagnostics(seen: Seen): string {
  const { displays, launcher } = seen
  return [
    `event=${seen.event}`,
    `displays=${String(displays?.length ?? 0)}`,
    `cursorDisplay=${String(displayIndexForPoint(displays, seen.cursor))}`,
    ...mainParts(seen),
    ...(launcher
      ? [`launcherDisplay=${String(displayIndexForPoint(displays, middle(launcher)))}`]
      : [])
  ].join(' ')
}
