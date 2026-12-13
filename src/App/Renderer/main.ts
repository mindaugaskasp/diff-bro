import { createPinia } from 'pinia'
import { type VNode, createApp, h } from 'vue'
import App from './App.vue'
import { appI18n } from './appI18n'
import { installUpdateRecovery } from './installUpdateRecovery'
import { installWindowErrorHandlers } from './installWindowErrorHandlers'
import { vueErrorHandler } from './vueErrorHandler'
import './monacoSetup'
import '../../renderer/src/styles/tokens.css'
import '../../renderer/src/styles/themes.css'
import '../../renderer/src/styles/base.css'
import '../../renderer/src/styles/ui.css'
import '../../renderer/src/styles/monaco.css'

document.title = `Diff Bro v${window.api.appVersion}`

const pinia = createPinia()
const app = createApp({ render: (): VNode => h(App) })
app.use(pinia)
app.use(appI18n)
// Set before the mount, so even a startup failure logs.
app.config.errorHandler = vueErrorHandler(pinia)
installWindowErrorHandlers(pinia)
app.mount('#app')
installUpdateRecovery()
