import { type Ref, ref } from 'vue'

interface FormatConfirm {
  readonly asking: Ref<boolean>
  request: () => void
  confirm: () => void
  cancel: () => void
}

// Format replaces the whole content, so a saved snippet asks first.
export function useFormatConfirm({
  isSaved,
  run
}: {
  readonly isSaved: Readonly<Ref<boolean>>
  readonly run: () => void
}): FormatConfirm {
  const asking = ref(false)
  return {
    asking,
    request: (): void => {
      if (isSaved.value) asking.value = true
      else run()
    },
    confirm: (): void => {
      asking.value = false
      run()
    },
    cancel: (): void => {
      asking.value = false
    }
  }
}
