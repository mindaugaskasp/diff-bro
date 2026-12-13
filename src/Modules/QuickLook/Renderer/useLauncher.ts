import { ref } from 'vue'
import type { Launcher } from './Launcher'
import { launcherActions } from './launcherActions'
import { launcherKeys } from './launcherKeys'
import type { LauncherPorts } from './LauncherPorts'
import { launcherTools } from './launcherTools'
import { useComposeSheet } from './useComposeSheet'
import { useLauncherHandoff } from './useLauncherHandoff'
import { useLauncherRows } from './useLauncherRows'

// The floating quick look-up: snippets and the launcher's tools, kept
// light so that a summons is instant. Diffs stay in the main window.
export function useLauncher(ports: LauncherPorts): Launcher {
  const query = ref('')
  const selected = ref(0)
  const rows = useLauncherRows(ports.sources, query, selected)
  const tools = launcherTools()
  const compose = useComposeSheet({ ...ports, current: rows.current })
  const handoff = useLauncherHandoff(ports.handoff, rows.results)
  const actions = launcherActions({ ports, query, rows, tools, compose, handoff })
  const { onKeydown } = launcherKeys({
    ...rows,
    ...handoff,
    ...actions,
    selected,
    dismiss: handoff.animateOut
  })
  return {
    query,
    selected,
    ...rows,
    ...tools,
    compose,
    ...handoff,
    ...actions,
    dismiss: handoff.animateOut,
    onKeydown
  }
}
