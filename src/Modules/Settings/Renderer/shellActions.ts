import { normalizeLocale } from '../../../Shared/I18n/normalizeLocale'
import { isValidAccelerator } from '../../../Shared/Kernel/isValidAccelerator'
import { setLocale } from '../../../Shared/Ui/Locale/setLocale'
import type { SettingsPorts } from './SettingsPorts'
import type { SettingsSelf, ShellActions } from './SettingsStore'

export function shellActions(ports: SettingsPorts): ShellActions & ThisType<SettingsSelf> {
  return {
    // The window takes the language at once; main is told, for its menu
    // reads nothing again on its own.
    setLocale(id): void {
      const locale = normalizeLocale(id)
      this.locale = locale
      setLocale(locale)
      this.persist()
      ports.tellMainLocale(locale)
    },
    noteToolUsed(id): void {
      const next = ports.noteRecentTool(this.recentTools, id)
      if (next.join(',') === this.recentTools.join(',')) return
      this.recentTools = next
      this.persist()
    },
    markExamplesSeeded(): void {
      if (this.examplesSeeded) return
      this.examplesSeeded = true
      this.persist()
    },
    setQuickLookShortcut(stated): void {
      if (!isValidAccelerator(stated)) return
      this.quickLookShortcut = stated
      this.persist()
    }
  }
}
