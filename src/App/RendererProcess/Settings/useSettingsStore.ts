import { createSettingsStore } from '../../../Modules/Settings/renderer'
import { noteRecent } from '../../../Modules/TextTools/renderer'
import { storedText } from '../Persistence/storedText'
import { storeText } from '../Persistence/storeText'
import { settingsOutside } from './settingsOutside'

export const useSettingsStore = createSettingsStore({
  storage: {
    settingsText: (): unknown => storedText('settings'),
    themeName: (): unknown => storedText('theme'),
    storeSettings: (text): void => {
      storeText('settings', text)
    },
    storeTheme: (theme): void => {
      storeText('theme', theme)
    }
  },
  outside: settingsOutside,
  // A window with no bridge to main, as a test's is, tells no one.
  tellMainLocale: (locale): void => {
    const bridge: unknown = Reflect.get(window, 'api')
    const tell: unknown =
      typeof bridge === 'object' && bridge ? Reflect.get(bridge, 'setLocale') : null
    if (typeof tell === 'function') Reflect.apply(tell, bridge, [locale])
  },
  noteRecentTool: (recent, id) => noteRecent(recent, id)
})
