// Where stylesheets live outside the legacy components directory. Discovered
// rather than listed, so adding a slice or a module cannot leave its CSS outside
// the style and theme guards — which is the one way a directory move passes CI
// while removing enforcement.

import { existsSync, readdirSync, statSync } from 'fs'
import { join } from 'path'
import { fileURLToPath } from 'url'

// This file lives in scripts/lib, so the repo root is two levels up.
const root = fileURLToPath(new URL('../..', import.meta.url))
export const FEATURES_DIR = 'src/renderer/src/features'
const MODULES_DIR = 'src/Modules'
const SHARED_UI_STYLES = 'src/Shared/Ui/Styles'
// The design system itself: tokens, themes and the shared classes. The theme guard
// reads these; the style-token guard does not, as they are where the literals live.
export const GLOBAL_STYLES_DIR = 'src/Shared/Ui/GlobalStyles'
const APP_RENDERER_STYLES = 'src/App/Renderer/Styles'

function directoriesIn(dir) {
  const base = join(root, dir)
  if (!existsSync(base)) return []
  return readdirSync(base).filter((name) => statSync(join(base, name)).isDirectory())
}

export function featureNames() {
  return directoriesIn(FEATURES_DIR)
}

/** Every discovered stylesheet directory: slices, the shared UI kit, the shell, and modules. */
export function discoveredStyleDirs() {
  return [
    ...featureNames().map((name) => `${FEATURES_DIR}/${name}/components/styles`),
    SHARED_UI_STYLES,
    APP_RENDERER_STYLES,
    ...directoriesIn(MODULES_DIR).map((name) => `${MODULES_DIR}/${name}/Renderer/Styles`)
  ].filter((dir) => existsSync(join(root, dir)))
}
