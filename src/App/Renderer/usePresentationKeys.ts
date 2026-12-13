import { onBeforeUnmount, onMounted } from 'vue'
import { useUiStore } from '../../renderer/src/stores/uiStore.js'
import { presentationKeydown } from './presentationKeydown'

interface Presenting {
  readonly ['presenting']: boolean
  exitPresenting(): void
}

const presentingShell = (): Presenting => useUiStore()

export function usePresentationKeys(): void {
  const shell = presentingShell()
  const onKeydown = (pressed: KeyboardEvent): void => {
    presentationKeydown(pressed, {
      isPresenting: () => shell.presenting,
      exit: () => {
        shell.exitPresenting()
      }
    })
  }
  // On capture: Monaco and the dialogs stop the keys they handle.
  onMounted(() => {
    window.addEventListener('keydown', onKeydown, true)
  })
  onBeforeUnmount(() => {
    window.removeEventListener('keydown', onKeydown, true)
  })
}
