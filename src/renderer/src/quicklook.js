import { createApp } from 'vue'
import { createPinia } from 'pinia'
import QuickLook from './components/QuickLook.vue'
import { vueErrorHandler } from '../../App/Renderer/vueErrorHandler'
import { installWindowErrorHandlers } from '../../App/Renderer/installWindowErrorHandlers'
import { installUpdateRecovery } from '../../App/Renderer/installUpdateRecovery'
import { normalizeTheme, osTheme, resolveTheme, themeForDay } from '../../Modules/Settings/renderer'
import { storedText } from '../../App/Renderer/storedText'
import { appI18n as i18n } from '../../App/Renderer/appI18n'
import './styles/tokens.css'
import './styles/themes.css'
import './styles/base.css'
import './styles/ui.css'

// Match the main window's theme (and honour the daily-rotation Fun setting),
// re-applied on each summon in case the user changed it in the meantime.
function applyTheme() {
  let rotate
  try {
    rotate = JSON.parse(storedText('settings') ?? '{}')?.rotateThemeDaily === true
  } catch {
    rotate = false
  }
  document.documentElement.dataset.theme = rotate
    ? themeForDay()
    : resolveTheme(normalizeTheme(storedText('theme')), osTheme.isDark())
}
applyTheme()
osTheme.onChange(applyTheme)
window.api.onQuickLookShow(applyTheme)

const pinia = createPinia()
const app = createApp(QuickLook)
app.use(pinia)
app.use(i18n)
// Catch uncaught errors before the UI mounts, so even a startup failure logs.
app.config.errorHandler = vueErrorHandler(pinia)
installWindowErrorHandlers(pinia)
app.mount('#app')
installUpdateRecovery()
