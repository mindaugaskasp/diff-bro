import { effectScope, watch } from 'vue'
import { applyMonacoTheme } from './applyMonacoTheme'
import { useSettingsStore } from '../Settings/useSettingsStore'

const followed = new WeakSet<object>()

// Monaco's theme is one for the whole window: defined for the first editor,
// then again only when the app's theme changes, after data-theme is stamped.
// An editor names it and never defines it.
export function followEditorTheme(): void {
  const settings = useSettingsStore()
  if (followed.has(settings)) return
  followed.add(settings)
  applyMonacoTheme(settings.theme)
  effectScope(true).run(() => {
    watch(() => settings.theme, applyMonacoTheme, { flush: 'post' })
  })
}
