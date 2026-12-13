import { type ComputedRef, type Ref, type WritableComputedRef, computed, ref } from 'vue'
import { FORMAT_TYPES, formatAs, suggestedFormatType } from '../../../Modules/TextTools/renderer'
import { t } from '../../../Shared/Ui/Locale/t'
import { useDiffStore } from '../Comparison/useDiffStore'

interface FormatWiring {
  readonly content: Readonly<Ref<string>>
  readonly language: Readonly<Ref<string>>
  // Takes the formatted text.
  readonly apply: (text: string) => void
  // Told the type the content was not; a notice where none is given.
  readonly refuse?: (type: string) => void
}

const noticeInvalid = (type: string): void => {
  const labelKey = FORMAT_TYPES.find((format) => format.id === type)?.labelKey ?? type
  useDiffStore().showNotice(t('snippetFormat.invalid', { type: t(labelKey) }))
}

// The Format control: which type, and what pressing it does.
export function useSnippetFormat({
  content,
  language,
  apply,
  refuse = noticeInvalid
}: FormatWiring): {
  type: WritableComputedRef<string>
  canFormat: ComputedRef<boolean>
  format: () => void
} {
  const picked = ref<string | null>(null)
  const type = computed({
    get: () => picked.value ?? suggestedFormatType(language.value, content.value),
    set: (chosen: string) => {
      picked.value = chosen
    }
  })
  const canFormat = computed(() => content.value.trim() !== '')
  const format = (): void => {
    if (!canFormat.value) return
    const formatted = formatAs(type.value, content.value)
    if (formatted.ok) apply(formatted.text)
    else refuse(type.value)
  }
  return { type, canFormat, format }
}
