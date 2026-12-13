import { EDITOR_FONTS } from './editorFonts'
import { isFontInstalled } from './isFontInstalled'

export function installedFonts(measure: (css: string) => number): string[] {
  return EDITOR_FONTS.filter((family) => isFontInstalled(family, measure))
}
