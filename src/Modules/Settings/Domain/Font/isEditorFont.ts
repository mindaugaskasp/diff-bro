import { EDITOR_FONTS } from './editorFonts'

// The empty family is the default face. Any other has to be on the list:
// it reaches the stylesheet.
export function isEditorFont(family: unknown): family is string {
  return family === '' || EDITOR_FONTS.some((offered) => offered === family)
}
