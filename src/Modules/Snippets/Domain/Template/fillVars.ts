import { canFill } from './canFill'
import { parseTemplateVars } from './parseTemplateVars'

// The fill-ins a copy asks for, by the snippet's effective language.
export function fillVars(language: string, text: string | null | undefined): string[] {
  return canFill(language) ? parseTemplateVars(text) : []
}
