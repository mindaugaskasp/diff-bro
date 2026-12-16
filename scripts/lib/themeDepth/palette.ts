import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { THEMES as ALL_THEMES } from '../../../src/Modules/Settings/Domain/Theme/themes.ts'
import { GLOBAL_STYLES_DIR } from '../featureDirs.ts'
import { type TokenMap, tokenBlocks } from './tokenBlocks.ts'

export const ROOT = fileURLToPath(new URL('../../..', import.meta.url))

export const styleSheet = (name: string): string =>
  readFileSync(join(ROOT, GLOBAL_STYLES_DIR, name), 'utf8')

const tokenDefaults = tokenBlocks(styleSheet('tokens.css'))[':root']
const themeBlocks = tokenBlocks(styleSheet('themes.css'))

export const THEMES: readonly string[] = ALL_THEMES.map((theme) => theme.id)

export function tokenMapFor(theme: string): TokenMap {
  return {
    ...tokenDefaults,
    ...themeBlocks[':root'],
    ...themeBlocks[`:root[data-theme='${theme}']`]
  }
}
