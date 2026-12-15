// Where component stylesheets live. Discovered rather than listed, and at any
// depth, so a new concern folder cannot leave its CSS outside the style and
// theme guards — the one way a directory move passes CI while removing enforcement.

import { existsSync, readdirSync } from 'fs'
import { join } from 'path'
import { fileURLToPath } from 'url'

// This file lives in scripts/lib, so the repo root is two levels up.
const root = fileURLToPath(new URL('../..', import.meta.url))
const SOURCE_DIR = 'src'
const STYLES = 'Styles'
// The design system itself: tokens, themes and the shared classes. The theme guard
// reads these; the style-token guard does not, as they are where the literals live.
export const GLOBAL_STYLES_DIR = 'src/Shared/Ui/GlobalStyles'

function styleDirsUnder(dir) {
  return readdirSync(join(root, dir), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .flatMap((entry) => {
      const path = `${dir}/${entry.name}`
      return entry.name === STYLES ? [path, ...styleDirsUnder(path)] : styleDirsUnder(path)
    })
}

/** Every `Styles/` folder under src/, however deep: the UI kit, the shell and the modules. */
export function discoveredStyleDirs() {
  return existsSync(join(root, SOURCE_DIR)) ? styleDirsUnder(SOURCE_DIR).sort() : []
}
