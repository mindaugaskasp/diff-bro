import { launcherGutter } from './launcherGutter'
import type { LauncherRoute } from './launcherRoute'
import { launcherSize } from './launcherSize'
import { placeWindow } from './placeWindow'
import type { Area } from './Area'
import type { Size } from './Size'

// The card's top sits where the full card's would, so a compact card grows down from it.
export function launcherBounds(
  workArea: Area,
  launcher: { readonly route: LauncherRoute; readonly current: Size }
): Area {
  const full = launcherSize(workArea)
  const top = placeWindow(workArea, full)
  const gutter = launcherGutter(launcher.route)
  const width =
    launcher.route === 'overlay'
      ? full.width + gutter * 2
      : Math.min(launcher.current.width, full.width)
  const height =
    launcher.route === 'overlay'
      ? full.height + gutter * 2
      : Math.min(launcher.current.height, full.height)
  return {
    x: workArea.x + Math.round((workArea.width - width) / 2),
    y: Math.max(workArea.y, top.y - gutter),
    width,
    height
  }
}
