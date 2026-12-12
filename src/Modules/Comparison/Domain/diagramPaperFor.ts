import { effectiveDiagramMode } from './effectiveDiagramMode'

// The ground a diagram drawn against the app's own must bring with it, or
// none to keep the app's surface. Mermaid's themes are drawn for their own
// ground: a light diagram left on a dark surface is dark text on a dark
// wall.
export function diagramPaperFor(isDarkApp: boolean, pref?: unknown): '' | 'light' | 'dark' {
  const mode = effectiveDiagramMode(isDarkApp, pref)
  return mode === effectiveDiagramMode(isDarkApp) ? '' : mode
}
