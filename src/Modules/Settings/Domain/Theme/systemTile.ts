import { SYSTEM_THEME } from './systemTheme'
import type { Theme } from './Theme'

// The chip of System in the picker: half light, half dark.
export const SYSTEM_TILE: Theme = {
  id: SYSTEM_THEME,
  label: 'System',
  dark: false,
  swatch: {
    bg: 'linear-gradient(90deg, #ffffff 50%, #161b22 50%)',
    accent: '#0969da',
    add: '#3fb950',
    del: '#f85149'
  }
}
