import { type Ref, computed, ref, watch } from 'vue'
import type { Launcher } from './Launcher'
import { launcherActions } from './launcherActions'
import { launcherKeys } from './launcherKeys'
import type { LauncherPorts } from './LauncherPorts'
import { launcherTools } from './launcherTools'
import { shelfKey } from './shelfKey'
import { useCardSize } from './useCardSize'
import { useComposeSheet } from './useComposeSheet'
import { useDiscardGuard } from './useDiscardGuard'
import { useLauncherHandoff } from './useLauncherHandoff'
import { useLauncherRows } from './useLauncherRows'
import type { CardSizeState } from './CardSizeState'

interface Parts {
  readonly query: Ref<string>
  readonly rows: ReturnType<typeof useLauncherRows>
  readonly tools: ReturnType<typeof launcherTools>
  readonly compose: ReturnType<typeof useComposeSheet>
}

const hasWork = (parts: Parts): boolean =>
  parts.compose.isDirty.value || parts.tools.convertTool.value !== null

function cardOf(ports: LauncherPorts, parts: Parts): CardSizeState {
  return useCardSize(ports.sizing, {
    query: parts.query,
    rowCount: computed(() => parts.rows.results.value.length),
    isAway: computed(
      () => parts.tools.convertTool.value !== null || parts.compose.isComposing.value
    )
  })
}

// Sized for the next summons while hidden, so a resized window never shows a stale size.
function handoffOf(
  ...[ports, parts, card]: [LauncherPorts, Parts, CardSizeState]
): ReturnType<typeof useLauncherHandoff> {
  const hide = (): void => {
    card.start(hasWork(parts))
    ports.handoff.hide()
  }
  return useLauncherHandoff({ ...ports.handoff, hide }, parts.rows.results)
}

function keptDraft(
  parts: Parts,
  card: CardSizeState
): { isDraftKept: Ref<boolean>; start: (isBusy: boolean) => void } {
  const isDraftKept = ref(false)
  watch(parts.compose.isComposing, (isOn) => {
    if (!isOn) isDraftKept.value = false
  })
  return {
    isDraftKept,
    start: (isBusy): void => {
      isDraftKept.value = parts.compose.isDirty.value
      card.start(isBusy)
    }
  }
}

function partsOf(ports: LauncherPorts): { parts: Parts; selected: Ref<number> } {
  const query = ref('')
  const selected = ref(0)
  const rows = useLauncherRows(ports.sources, query, selected)
  const compose = useComposeSheet({ ...ports, current: rows.current })
  return { parts: { query, rows, tools: launcherTools(), compose }, selected }
}

// The floating quick look-up: snippets and the launcher's tools, kept
// light so that a summons is instant. Diffs stay in the main window.
export function useLauncher(ports: LauncherPorts): Launcher {
  const { parts, selected } = partsOf(ports)
  const { query, rows, tools, compose } = parts
  const card = cardOf(ports, parts)
  const handoff = handoffOf(ports, parts, card)
  const { isDraftKept, start } = keptDraft(parts, card)
  const actions = launcherActions({ ports, ...parts, handoff, start })
  const keys = launcherKeys({
    ...rows,
    ...handoff,
    ...actions,
    selected,
    dismiss: handoff.animateOut
  })
  watch([query, selected], handoff.clearCue)
  return {
    query,
    selected,
    ...rows,
    ...tools,
    compose,
    ...handoff,
    ...actions,
    card,
    isDraftKept,
    discardGuard: useDiscardGuard(compose),
    dismiss: handoff.animateOut,
    onKeydown: shelfKey(card, keys.onKeydown)
  }
}
