// Discovered rather than listed, at any depth: a directory move must not leave CSS outside the guards.
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../..', import.meta.url))
const SOURCE_DIR = 'src'
const STYLES = 'Styles'
export const GLOBAL_STYLES_DIR = 'src/Shared/Ui/GlobalStyles'

function styleDirsUnder(dir: string): string[] {
  return readdirSync(join(root, dir), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .flatMap((entry) => {
      const path = `${dir}/${entry.name}`
      return entry.name === STYLES ? [path, ...styleDirsUnder(path)] : styleDirsUnder(path)
    })
}

export function discoveredStyleDirs(): string[] {
  return existsSync(join(root, SOURCE_DIR)) ? styleDirsUnder(SOURCE_DIR).toSorted() : []
}
