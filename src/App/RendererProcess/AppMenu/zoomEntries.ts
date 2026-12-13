import { MOD } from '../../../Shared/Ui/Keyboard/mod'
import type { AppMenuEntry, Dispatch } from './AppMenuEntry'
import { menuEntry } from './menuEntry'

const ZOOMS = [
  ['menu.view.zoomIn', 'zoom-in', '+'],
  ['menu.view.zoomOut', 'zoom-out', '-'],
  ['menu.view.resetZoom', 'zoom-reset', '0']
] as const

// Kept out of the palette: a zoom is a key held down, not a command looked up.
export const zoomEntries = (dispatch: Dispatch): readonly AppMenuEntry[] =>
  ZOOMS.map(([key, action, stroke]) => ({
    ...menuEntry(dispatch, { key, action, keys: `${MOD}+${stroke}` }),
    ['paletteHidden']: true
  }))
