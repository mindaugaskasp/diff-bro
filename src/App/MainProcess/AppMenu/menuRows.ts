import type { MenuItemConstructorOptions } from 'electron'
import { t } from '../Locale/t'

type Send = (action: string) => void
type Asked = [send: Send, named: string, accelerator: string | null, action: string]

const labelledRow = (...[send, label, accelerator, action]: Asked): MenuItemConstructorOptions => ({
  label,
  ...(accelerator ? { accelerator } : {}),
  click: (): void => {
    send(action)
  }
})

// A menu row: its catalogue key under menu., an accelerator where it has
// one, and the action it sends. Translated as the menu is built, so a menu
// is built again when the language changes.
export const MENU_ROWS = {
  row: (...[send, key, accelerator, action]: Asked): MenuItemConstructorOptions =>
    labelledRow(send, t(`menu.${key}`), accelerator, action),
  labelledRow,
  group: (key: string, submenu: MenuItemConstructorOptions[]): MenuItemConstructorOptions => ({
    label: t(`menu.${key}`),
    submenu
  })
}
