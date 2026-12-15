import type { LauncherRoute } from './launcherRoute'

const OVERLAY_GUTTER = 20

export function launcherGutter(route: LauncherRoute): number {
  return route === 'overlay' ? OVERLAY_GUTTER : 0
}
