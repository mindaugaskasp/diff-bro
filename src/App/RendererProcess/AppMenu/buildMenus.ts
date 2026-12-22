import type { Dispatch } from './AppMenuEntry'
import { editSection } from './editSection'
import { fileSection } from './fileSection'
import { helpSection } from './helpSection'
import type { MenuLook } from './MenuLook'
import { securitySection } from './securitySection'
import { toolsSection } from './toolsSection'
import { viewSection } from './viewSection'
import type { AppMenuSection } from './AppMenuSection'

// The menu strip of Windows and Linux, and the palette's commands. Every key
// here has a twin in the native menu, which is what binds it.
export function buildMenus(dispatch: Dispatch, look: MenuLook): AppMenuSection[] {
  return [
    fileSection(dispatch),
    editSection(dispatch),
    viewSection(dispatch, look),
    securitySection(dispatch),
    toolsSection(dispatch),
    helpSection(dispatch)
  ]
}
