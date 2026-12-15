import { onboardingShell } from './onboardingShell'
import { useSettingsStore } from '../Settings/useSettingsStore'

const SEARCHABLE: ReadonlySet<string> = new Set(['diffs', 'snippets'])

// Opens what a tip's Show me lights, the way a tour readies its first step.
export function prepareTip(prepare: string | undefined): void {
  if (prepare === undefined) return
  const settings = useSettingsStore()
  settings.setSidebarCollapsed(false)
  if (prepare === 'snippets')
    Object.assign(onboardingShell(), { sidebarQuery: '', sidebarTags: [] })
  if (prepare === 'snippets' || !SEARCHABLE.has(settings.sidebarPanel))
    settings.setSidebarPanel('snippets')
}
