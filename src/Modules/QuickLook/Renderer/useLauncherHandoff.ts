import { type ComputedRef, type Ref, computed, ref } from 'vue'
import type { QuickLookRow } from '../Domain/QuickLookRow'
import type { HandoffPorts } from './HandoffPorts'
import { useFadeOut } from './useFadeOut'

const HIDE_AFTER_COPY_MS = 600

export type CopyCue = { readonly name: string } | 'refused' | null

export interface Handoff {
  readonly isClosing: Ref<boolean>
  readonly copyCue: Ref<CopyCue>
  readonly isCopied: ComputedRef<boolean>
  // The row the cue shows on; -1 for a copy that has none.
  readonly copiedIndex: Ref<number>
  copy: (row: number) => Promise<void>
  take: (text: string, name: string) => Promise<void>
  clearCue: () => void
  animateOut: () => void
  // The card fades, then the exit runs in place of the hide.
  fadeOutThen: (exit: () => void) => void
  reset: () => void
}

function copier(
  ports: HandoffPorts,
  cue: (landed: { readonly cue: CopyCue; readonly row: number }) => void
): (text: string | null, taken: { name: string; row: number }) => Promise<void> {
  return async (text, taken) => {
    const isCopied = text !== null && (await ports.copyText(text)).ok
    cue(isCopied ? { cue: { name: taken.name }, row: taken.row } : { cue: 'refused', row: -1 })
  }
}

function useCue(animateOut: () => void): {
  copyCue: Ref<CopyCue>
  copiedIndex: Ref<number>
  cue: (landed: { readonly cue: CopyCue; readonly row: number }) => void
  clearCue: () => void
  cancelHide: () => void
} {
  const copyCue = ref<CopyCue>(null)
  const copiedIndex = ref(-1)
  const held: { hide: ReturnType<typeof setTimeout> | undefined } = { hide: undefined }
  return {
    copyCue,
    copiedIndex,
    cue: (landed): void => {
      copyCue.value = landed.cue
      copiedIndex.value = landed.row
      if (landed.cue !== 'refused') held.hide = setTimeout(animateOut, HIDE_AFTER_COPY_MS)
    },
    cancelHide: (): void => {
      clearTimeout(held.hide)
    },
    clearCue: (): void => {
      clearTimeout(held.hide)
      copyCue.value = null
      copiedIndex.value = -1
    }
  }
}

// "Take it and get out of the way": a copy and the dismissal are one
// concern, for every copy ends in one.
export function useLauncherHandoff(
  ports: HandoffPorts,
  results: { readonly ['value']: readonly QuickLookRow[] }
): Handoff {
  const fade = useFadeOut()
  const animateOut = (): void => {
    fade.fadeOutThen(ports.hide)
  }
  const { cue, cancelHide, ...cueing } = useCue(animateOut)
  const copyAndCue = copier(ports, cue)
  return {
    ...fade,
    ...cueing,
    isCopied: computed(
      () => typeof cueing.copyCue.value === 'object' && cueing.copyCue.value !== null
    ),
    animateOut,
    copy: async (row): Promise<void> => {
      const chosen = results.value[row]
      if (chosen?.kind !== 'snippet') return
      await copyAndCue(await ports.load(chosen.id), { name: chosen.name ?? '', row })
    },
    take: (text, name) => copyAndCue(text, { name, row: -1 }),
    reset: (): void => {
      cancelHide()
      fade.reset()
      cueing.clearCue()
    }
  }
}
