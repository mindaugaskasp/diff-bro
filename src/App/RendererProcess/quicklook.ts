import { createPinia } from 'pinia'
import { type VNode, createApp, h } from 'vue'
import { osTheme } from '../../Modules/Settings/renderer'
import { appI18n } from './Locale/appI18n'
import { startInLocale } from './Locale/startInLocale'
import { installUpdateRecovery } from './BundleUpdate/installUpdateRecovery'
import { installWindowErrorHandlers } from './ErrorLog/installWindowErrorHandlers'
import { launcherTheme } from './QuickLook/launcherTheme'
import { pageRoute } from './QuickLook/pageRoute'
import { launcherGutter } from '../../Modules/QuickLook/renderer'
import QuickLook from './QuickLook/QuickLook.vue'
import { vueErrorHandler } from './ErrorLog/vueErrorHandler'
import '../../Shared/Ui/GlobalStyles/tokens.css'
import '../../Shared/Ui/GlobalStyles/themes.css'
import '../../Shared/Ui/GlobalStyles/base.css'
import '../../Shared/Ui/GlobalStyles/ui.css'

// Re-applied on each summons, in case the main window's theme changed meanwhile.
const applyTheme = (): void => {
  document.documentElement.dataset['theme'] = launcherTheme()
}
applyTheme()
document.documentElement.dataset['launcherRoute'] = pageRoute()
document.documentElement.style.setProperty(
  '--ql-gutter',
  `${String(launcherGutter(pageRoute()))}px`
)
osTheme.onChange(applyTheme)
window.api.onQuickLookShow(applyTheme)

const pinia = createPinia()
const app = createApp({ render: (): VNode => h(QuickLook) })
app.use(pinia)
app.use(appI18n)
// Set before the mount, so even a startup failure logs.
app.config.errorHandler = vueErrorHandler(pinia)
installWindowErrorHandlers(pinia)
startInLocale(() => {
  app.mount('#app')
})
installUpdateRecovery()
