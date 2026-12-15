import { SIDEBAR_PANELS } from './sidebarPanels'

// The panel the sidebar opens on: Home where the file names none it has.
export function sanitizeSidebarPanel(id: unknown): string {
  return SIDEBAR_PANELS.find((panel) => panel === id) ?? 'home'
}
