import type { WebContents } from 'electron'
import { devUrl } from '../Window/devUrl'

// Every window's own fence (docs/standards.md, rule 1): it opens no other
// window and goes nowhere; only the dev server's reloads may navigate.
export function denyNavigation(contents: WebContents): void {
  contents.setWindowOpenHandler(() => ({ action: 'deny' }))
  const served = devUrl()
  contents.on('will-navigate', (navigation, url) => {
    if (served === undefined || served === '' || !url.startsWith(served)) {
      navigation.preventDefault()
    }
  })
}
