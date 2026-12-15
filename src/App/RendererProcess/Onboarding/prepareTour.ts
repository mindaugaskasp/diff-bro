import type { DiagramExamples } from '../../../Modules/Onboarding/renderer'
import { diagramExamples } from './diagramExamples'
import { onboardingShell } from './onboardingShell'
import { useSettingsStore } from '../Settings/useSettingsStore'

// The Snippets panel in view with nothing filtering it, so the rows a
// step rings are there.
export async function prepareTour(
  id: string
): Promise<{ readonly examples?: DiagramExamples } | null> {
  Object.assign(onboardingShell(), { showSettingsDialog: false, sidebarQuery: '', sidebarTags: [] })
  const settings = useSettingsStore()
  settings.setSidebarCollapsed(false)
  settings.setSidebarPanel('snippets')
  if (id !== 'diagrams') return {}
  const examples = await diagramExamples()
  return examples ? { examples } : null
}
