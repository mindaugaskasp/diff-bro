import { fittedBounds, launcherSize } from '../../../Modules/QuickLook/index'
import { LAUNCHER } from './launcher'
import { LAUNCHER_ROUTE } from './launcherRoute'
import { moveLauncher } from './moveLauncher'

// The page names the size, so it is held to the full card here.
export function fitLauncher(size: { readonly width: number; readonly height: number }): void {
  const launcher = LAUNCHER.current()
  if (LAUNCHER_ROUTE !== 'native' || launcher === null) return
  const full = launcherSize()
  moveLauncher(
    launcher,
    fittedBounds(launcher.getBounds(), {
      width: Math.min(size.width, full.width),
      height: Math.min(size.height, full.height)
    })
  )
}
