import { createPinia } from 'pinia'
import { type VNode, createApp, h } from 'vue'
import App from './App.vue'
import { appI18n } from './Locale/appI18n'
import { startInLocale } from './Locale/startInLocale'
import { installUpdateRecovery } from './BundleUpdate/installUpdateRecovery'
import { installWindowErrorHandlers } from './ErrorLog/installWindowErrorHandlers'
import { vueErrorHandler } from './ErrorLog/vueErrorHandler'
import { warmMonaco } from './Editor/warmMonaco'
import { installStoreFailureNotice } from './Window/installStoreFailureNotice'
import '../../Shared/Ui/GlobalStyles/tokens.css'
import '../../Shared/Ui/GlobalStyles/themes.css'
import '../../Shared/Ui/GlobalStyles/base.css'
import '../../Shared/Ui/GlobalStyles/ui.css'
import '../../Shared/Ui/GlobalStyles/monaco.css'

document.title = `Diff Bro v${window.api.appVersion}`

const pinia = createPinia()
const app = createApp({ render: (): VNode => h(App) })
app.use(pinia)
app.use(appI18n)
// Set before the mount, so even a startup failure logs.
app.config.errorHandler = vueErrorHandler(pinia)
installWindowErrorHandlers(pinia)
installStoreFailureNotice(pinia)
startInLocale(() => {
  app.mount('#app')
})
warmMonaco()
installUpdateRecovery()
