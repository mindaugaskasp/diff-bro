import { type Ref, ref } from 'vue'
import { t } from '../../../Shared/Ui/Locale/t'
import { useDiffStore } from '../Comparison/useDiffStore'

type CopyFile = { readonly name: string; readonly content: string } | { readonly error: string }

// Asked once and shared: a command that silently does nothing is worse
// than one not offered, so a caller hides its control where this is false.
const isSupported = ref(true)
const asked = { isAsked: false }

function askSupport(): void {
  asked.isAsked = true
  const ask: unknown = Reflect.get(Object(Reflect.get(window, 'api')), 'canCopyAsFile')
  Promise.resolve(typeof ask === 'function' ? Reflect.apply(ask, window.api, []) : undefined)
    .then((answer: unknown) => {
      isSupported.value = answer !== false
    })
    .catch(() => {
      isSupported.value = false
    })
}

async function copyFile(file: CopyFile): Promise<'copied' | 'refused'> {
  const comparison = useDiffStore()
  if ('error' in file) {
    comparison.showNotice(file.error)
    return 'refused'
  }
  const answer: unknown = await window.api.copyAsFile(file.name, file.content)
  const isLanded = Boolean(Reflect.get(Object(answer), 'ok'))
  comparison.showNotice(
    isLanded
      ? t('copyAsFile.copied', { name: Reflect.get(Object(answer), 'name') })
      : t('diffNotices.couldNotCopyThatAs')
  )
  // Only a plain yes counts as landed.
  return Reflect.get(Object(answer), 'ok') === true ? 'copied' : 'refused'
}

// Whether this platform can carry a file on the clipboard, and the copy
// itself, which answers whether it landed.
export function useCopyAsFile(): {
  supported: Ref<boolean>
  copyFile: (file: CopyFile) => Promise<'copied' | 'refused'>
} {
  if (!asked.isAsked) askSupport()
  return { supported: isSupported, copyFile }
}
