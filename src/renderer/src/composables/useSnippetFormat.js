import { computed, ref } from 'vue'
import { FORMAT_TYPES, formatAs, suggestedFormatType } from '../../../Modules/TextTools/renderer'
import { useDiffStore } from '../../../App/Renderer/useDiffStore'
import { t } from '../i18n'

function noticeInvalid(type) {
  const labelKey = FORMAT_TYPES.find((entry) => entry.id === type).labelKey
  useDiffStore().showNotice(t('snippetFormat.invalid', { type: t(labelKey) }))
}

/**
 * The Format control's state: which type, and what pressing it does.
 * @param {object} o
 * @param {import('vue').Ref<string>} o.content
 * @param {import('vue').Ref<string>} o.language
 * @param {(text: string) => void} o.apply    takes the formatted text
 * @param {(type: string) => void} [o.refuse] told the type the content was not; a notice by default
 */
export function useSnippetFormat({ content, language, apply, refuse = noticeInvalid }) {
  const picked = ref(null)
  const type = computed({
    get: () => picked.value ?? suggestedFormatType(language.value, content.value),
    set: (value) => (picked.value = value)
  })
  const canFormat = computed(() => !!content.value.trim())

  function format() {
    if (!canFormat.value) return
    const result = formatAs(type.value, content.value)
    if (result.ok) apply(result.text)
    else refuse(type.value)
  }

  return { type, canFormat, format }
}
