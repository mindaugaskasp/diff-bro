import type { WebContents } from 'electron'
import { DEV_URL } from '../Window/devUrl'

// Every window's own fence (docs/standards.md, rule 1): it opens no other
// window and goes nowhere; only the dev server's reloads may navigate.
export function denyNavigation(contents: WebContents): void {
  contents.setWindowOpenHandler(() => ({ action: 'deny' }))
  contents.on('will-navigate', (navigation, url) => {
    if (DEV_URL === undefined || DEV_URL === '' || !url.startsWith(DEV_URL)) {
      navigation.preventDefault()
    }
  })
}
