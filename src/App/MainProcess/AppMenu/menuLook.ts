import type { MenuView } from '../../../Modules/AppMenu/index'

interface MenuLook extends MenuView {
  readonly quickLookKeys: string | null
}

const held: { look: MenuLook } = {
  look: { isSidebarHidden: false, isDarkGround: false, quickLookKeys: null }
}

// What the View menu's rows name, as the window and the shortcut last said.
export const MENU_LOOK = {
  current: (): MenuLook => held.look,
  noteView: (view: MenuView): void => {
    held.look = { ...held.look, ...view }
  },
  noteQuickLookKeys: (quickLookKeys: string | null): void => {
    held.look = { ...held.look, quickLookKeys }
  }
}
