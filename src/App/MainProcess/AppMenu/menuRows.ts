import type { MenuItemConstructorOptions } from 'electron'
import { t } from '../Locale/t'

type Send = (action: string) => void

// A menu row: its catalogue key under menu., an accelerator where it has
// one, and the action it sends. Translated as the menu is built, so a menu
// is built again when the language changes.
export const MENU_ROWS = {
  row: (
    ...[send, key, accelerator, action]: [Send, string, string | null, string]
  ): MenuItemConstructorOptions => ({
    label: t(`menu.${key}`),
    ...(accelerator ? { accelerator } : {}),
    click: (): void => {
      send(action)
    }
  }),
  group: (key: string, submenu: MenuItemConstructorOptions[]): MenuItemConstructorOptions => ({
    label: t(`menu.${key}`),
    submenu
  })
}
