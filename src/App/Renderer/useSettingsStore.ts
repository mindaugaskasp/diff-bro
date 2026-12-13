import { createSettingsStore } from '../../Modules/Settings/renderer'
import { noteRecent } from '../../Modules/TextTools/renderer'
import { loadPersisted, savePersisted } from '../../renderer/src/persist.js'
import { settingsOutside } from './settingsOutside'

export const useSettingsStore = createSettingsStore({
  storage: {
    settingsText: (): unknown => loadPersisted('settings'),
    themeName: (): unknown => loadPersisted('theme'),
    storeSettings: (text): void => {
      savePersisted('settings', text)
    },
    storeTheme: (theme): void => {
      savePersisted('theme', theme)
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
