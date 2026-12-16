// X11 forwards no pointer moves to an ignoring window, and paints a transparent one black without a compositor.
export type LauncherRoute = 'overlay' | 'native'

export function launcherRoute(platform: string): LauncherRoute {
  return platform === 'linux' ? 'native' : 'overlay'
}
