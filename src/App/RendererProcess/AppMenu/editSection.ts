import { MOD } from '../../../Shared/Ui/Keyboard/mod'
import { t } from '../../../Shared/Ui/Locale/t'
import type { Dispatch } from './AppMenuEntry'
import { menuEntry } from './menuEntry'
import { SEPARATOR } from './separator'
import type { AppMenuSection } from './AppMenuSection'

// Copying a side is Shift over the digit that opens it.
const copyEntries = (dispatch: Dispatch): AppMenuSection['items'] => [
  menuEntry(dispatch, { key: 'menu.edit.copyPatch', action: 'copy-diff', keys: `${MOD}+Shift+C` }),
  menuEntry(dispatch, {
    key: 'menu.edit.copyFile',
    action: 'copy-diff-file',
    keys: `${MOD}+Shift+F`
  }),
  menuEntry(dispatch, { key: 'menu.edit.copyLeft', action: 'copy-left', keys: `${MOD}+Shift+1` }),
  menuEntry(dispatch, { key: 'menu.edit.copyRight', action: 'copy-right', keys: `${MOD}+Shift+2` })
]

export const editSection = (dispatch: Dispatch): AppMenuSection => ({
  id: 'edit',
  label: t('menu.edit.title'),
  items: [
    menuEntry(dispatch, { key: 'menu.edit.swapSides', action: 'swap', keys: `${MOD}+Shift+S` }),
    { label: t('menu.edit.copy'), items: copyEntries(dispatch) },
    menuEntry(dispatch, { key: 'menu.edit.applyPatch', action: 'apply-patch' }),
    SEPARATOR,
    menuEntry(dispatch, { key: 'menu.edit.nextChange', action: 'next-change', keys: 'F7' }),
    menuEntry(dispatch, {
      key: 'menu.edit.previousChange',
      action: 'previous-change',
      keys: 'Shift+F7'
    }),
    SEPARATOR,
    menuEntry(dispatch, { key: 'menu.edit.pasteMode', action: 'toggle-paste', keys: `${MOD}+T` })
  ]
})
