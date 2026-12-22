import { CLAUDE_SURFACES } from './claudeSurfaces.ts'
import { COMPARISON_SURFACES } from './comparisonSurfaces.ts'
import { DIALOG_SURFACES } from './dialogSurfaces.ts'
import { EDITOR_SURFACES } from './editorSurfaces.ts'
import { KEY_SURFACES } from './keySurfaces.ts'
import { LAN_SURFACES } from './lanSurfaces.ts'
import { LAUNCHER_SURFACES } from './launcherSurfaces.ts'
import { MERGE_SURFACES } from './mergeSurfaces.ts'
import { ROW_MENU_SURFACES } from './rowMenuSurfaces.ts'
import { RUN_SURFACES } from './runSurfaces.ts'
import { SETTINGS_SURFACES } from './settingsSurfaces.ts'
import { SIDEBAR_SURFACES } from './sidebarSurfaces.ts'
import { SNIPPET_SURFACES } from './snippetSurfaces.ts'
import type { Surface } from './Surface.ts'
import { TIP_SURFACES } from './tipSurfaces.ts'
import { TOOLBAR_SURFACES } from './toolbarSurfaces.ts'
import { TOOL_SURFACES } from './toolSurfaces.ts'
import { TOUR_SURFACES } from './tourSurfaces.ts'

// Walk order matters: a surface's close leaves the app the way the next one expects it.
const SURFACES: readonly Surface[] = [
  ...LAN_SURFACES,
  ...RUN_SURFACES,
  ...SNIPPET_SURFACES,
  ...MERGE_SURFACES,
  ...LAUNCHER_SURFACES,
  ...EDITOR_SURFACES,
  ...SIDEBAR_SURFACES,
  ...ROW_MENU_SURFACES,
  ...KEY_SURFACES,
  ...CLAUDE_SURFACES,
  ...COMPARISON_SURFACES,
  ...TOOLBAR_SURFACES,
  ...SETTINGS_SURFACES,
  ...DIALOG_SURFACES,
  ...TOOL_SURFACES,
  ...TOUR_SURFACES,
  ...TIP_SURFACES
]

// SWEEP_ONLY names a subset while a new surface is being built.
export function chosenSurfaces(): readonly Surface[] {
  const only = (process.env['SWEEP_ONLY'] ?? '').split(',').filter(Boolean)
  return only.length ? SURFACES.filter((surface) => only.includes(surface.name)) : SURFACES
}
