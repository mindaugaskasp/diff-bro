import type { launcherRoute } from '../../../Modules/QuickLook/renderer'

// Main names the route in the page's address, so the page needs no platform sniffing.
export function pageRoute(): ReturnType<typeof launcherRoute> {
  return window.location.hash === '#native' ? 'native' : 'overlay'
}
