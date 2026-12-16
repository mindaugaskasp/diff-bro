import { type ComputedRef, type Ref, computed, ref } from 'vue'
import type { FooterLine } from '../Domain/FooterLine'
import { footerFor } from '../Domain/footerFor'
import type { Size } from '../Domain/Geometry'
import type { Launcher } from './Launcher'

export interface ViewPorts {
  readonly isOverlay: boolean
  readonly toolOutput: () => { readonly text: string; readonly language: string } | null
}

interface Footers {
  readonly rowsFooter: ComputedRef<FooterLine>
  readonly toolFooter: ComputedRef<FooterLine>
  readonly composeFooter: FooterLine
}

export interface LauncherView extends Footers {
  readonly cardStyle: ComputedRef<Record<string, string> | undefined>
  readonly shelf: ComputedRef<'hidden' | 'shown' | null>
  readonly isEntering: Ref<boolean>
  enter: () => void
  toggleShelf: () => void
  takeToolOutput: () => void
  keepToolOutput: () => void
}

const sizeStyle = (size: Size): Record<string, string> => ({
  width: `${String(size.width)}px`,
  height: `${String(size.height)}px`
})

function footersOf(launcher: Launcher): Footers {
  return {
    rowsFooter: computed(() =>
      footerFor({
        mode: 'list',
        row: launcher.current.value,
        isToolsOpen: launcher.isToolsOpen.value,
        isLibraryOpen: launcher.isLibraryOpen.value,
        copied: launcher.copyCue.value,
        rowCount: launcher.results.value.length
      })
    ),
    toolFooter: computed(() =>
      footerFor({
        mode: 'tool',
        row: null,
        isToolsOpen: false,
        toolGroupKey: launcher.convertTool.value?.groupKey ?? '',
        copied: launcher.copyCue.value
      })
    ),
    composeFooter: footerFor({ mode: 'compose', row: null, isToolsOpen: false })
  }
}

function shelfOf(launcher: Launcher): ComputedRef<'hidden' | 'shown' | null> {
  return computed(() => {
    if (!launcher.card.isCompact.value || launcher.query.value.trim() !== '') return null
    return launcher.card.size.value.kind === 'bare' ? 'hidden' : 'shown'
  })
}

function toolKeys(
  launcher: Launcher,
  ports: ViewPorts
): Pick<LauncherView, 'takeToolOutput' | 'keepToolOutput'> {
  return {
    takeToolOutput: (): void => {
      const output = ports.toolOutput()
      if (output) void launcher.take(output.text, launcher.convertTool.value?.name ?? '')
    },
    keepToolOutput: (): void => {
      const output = ports.toolOutput()
      if (output) launcher.keepAsSnippet(output.text, output.language)
    }
  }
}

export function useLauncherView(launcher: Launcher, ports: ViewPorts): LauncherView {
  const shelf = shelfOf(launcher)
  const isEntering = ref(false)
  return {
    ...footersOf(launcher),
    ...toolKeys(launcher, ports),
    cardStyle: computed(() =>
      ports.isOverlay ? sizeStyle(launcher.card.pixels.value) : undefined
    ),
    shelf,
    isEntering,
    enter: (): void => {
      isEntering.value = true
      requestAnimationFrame(() => requestAnimationFrame(() => (isEntering.value = false)))
    },
    toggleShelf: (): void => {
      if (shelf.value === 'hidden') launcher.card.showFull()
      else launcher.card.collapse()
    }
  }
}
