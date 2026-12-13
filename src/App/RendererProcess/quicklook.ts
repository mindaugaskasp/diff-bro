import { createPinia } from 'pinia'
import { type VNode, createApp, h } from 'vue'
import { osTheme } from '../../Modules/Settings/renderer'
import { appI18n } from './appI18n'
import { installUpdateRecovery } from './installUpdateRecovery'
import { installWindowErrorHandlers } from './installWindowErrorHandlers'
import { launcherTheme } from './launcherTheme'
import QuickLook from './QuickLook.vue'
import { vueErrorHandler } from './vueErrorHandler'
import '../../Shared/Ui/GlobalStyles/tokens.css'
import '../../Shared/Ui/GlobalStyles/themes.css'
import '../../Shared/Ui/GlobalStyles/base.css'
import '../../Shared/Ui/GlobalStyles/ui.css'

// Re-applied on each summons, in case the main window's theme changed meanwhile.
const applyTheme = (): void => {
  document.documentElement.dataset['theme'] = launcherTheme()
}
applyTheme()
osTheme.onChange(applyTheme)
window.api.onQuickLookShow(applyTheme)

const pinia = createPinia()
const app = createApp({ render: (): VNode => h(QuickLook) })
app.use(pinia)
app.use(appI18n)
// Set before the mount, so even a startup failure logs.
app.config.errorHandler = vueErrorHandler(pinia)
installWindowErrorHandlers(pinia)
app.mount('#app')
installUpdateRecovery()
