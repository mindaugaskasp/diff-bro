import { type Ref, getCurrentInstance, onBeforeUnmount } from 'vue'
import { findKeyAction } from '../../../../Shared/Ui/Keyboard/findKeyAction'

interface FindKeys {
  // The snippet document.
  readonly root: Readonly<Ref<HTMLElement | null>>
  readonly editing: Readonly<Ref<boolean>>
  readonly openFind: (withReplace: boolean) => void
  readonly isMac?: boolean
}

const OWN_KEYS = '.monaco-editor, [role="dialog"], [role="alertdialog"]'

const isOwnTarget = (target: unknown): boolean => {
  const closest: unknown = Reflect.get(Object(target), 'closest')
  return typeof closest === 'function' && Reflect.apply(closest, target, [OWN_KEYS]) !== null
}

// Find and replace on the window: after a save, focus sits on the body,
// outside the snippet. Answers the function that stops listening.
export function useSnippetFindKeys({
  root,
  editing,
  openFind,
  isMac = navigator.platform.startsWith('Mac')
}: FindKeys): () => void {
  const onKeydown = (pressed: KeyboardEvent): void => {
    const action = findKeyAction(pressed, { isMac })
    if (!action || !root.value?.offsetParent || isOwnTarget(pressed.target)) return
    pressed.preventDefault()
    openFind(action === 'replace' || editing.value)
  }
  window.addEventListener('keydown', onKeydown)
  const stop = (): void => {
    window.removeEventListener('keydown', onKeydown)
  }
  if (getCurrentInstance()) onBeforeUnmount(stop)
  return stop
}
