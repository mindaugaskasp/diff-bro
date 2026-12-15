import { launcherGutter, launcherSize, type useLauncher } from '../../../Modules/QuickLook/renderer'
import { storedSetting } from '../Persistence/storedSetting'
import { pageRoute } from './pageRoute'

type Sizing = Parameters<typeof useLauncher>[0]['sizing']

// The overlay window is the card plus its gutter; a resized one learns the display from the screen.
function fullSize(): { width: number; height: number } {
  const route = pageRoute()
  if (route === 'native') {
    return launcherSize({ width: window.screen.availWidth, height: window.screen.availHeight })
  }
  const gutter = launcherGutter(route) * 2
  return { width: window.innerWidth - gutter, height: window.innerHeight - gutter }
}

export function launcherSizing(): Sizing {
  return {
    isCompact: () => storedSetting('quickLookCompact') !== false,
    fullSize,
    fit: (size): void => {
      if (pageRoute() === 'native') void window.api.quickLookFit(size)
    }
  }
}
