import { MOD } from '../../../Shared/Ui/Keyboard/mod'
import type { AppMenuEntry, Dispatch } from './AppMenuEntry'
import { menuEntry } from './menuEntry'

// The four display options, in the order the View menu and its toolbar twin
// show them. Whitespace and Focus carry no keys: the free ones are worth more elsewhere.
export const displayEntries = (dispatch: Dispatch): readonly AppMenuEntry[] => [
  menuEntry(dispatch, {
    key: 'menu.view.toggleStructure',
    action: 'toggle-structure',
    keys: `${MOD}+Shift+D`
  }),
  menuEntry(dispatch, { key: 'menu.view.toggleSplit', action: 'toggle-split', keys: `${MOD}+\\` }),
  menuEntry(dispatch, { key: 'menu.view.toggleWhitespace', action: 'toggle-whitespace' }),
  menuEntry(dispatch, { key: 'menu.view.toggleFocus', action: 'toggle-focus' })
]
