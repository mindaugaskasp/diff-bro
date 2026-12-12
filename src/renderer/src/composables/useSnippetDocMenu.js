import { computed } from 'vue'
import { t } from '../i18n'
import { MOD } from '../keys'
import { useCopyAsFile } from './useCopyAsFile'
import { SNIPPET_FILE_ERROR_KEYS, snippetFile } from '../../../Modules/Clipboard/renderer'
import { useDiffStore } from '../../../App/Renderer/useDiffStore'
import { useLanStore } from '../../../App/Renderer/useLanStore'
import { useShareStore } from '../../../App/Renderer/useShareStore'

const repairItem = () => ({
  action: 'repair',
  label: t('snippetEditorActions.repair'),
  icon: 'wrench'
})

export function useSnippetDocMenu(props, emit) {
  const lan = useLanStore()
  const { supported: canCopyFile, copyFile } = useCopyAsFile()
  async function copyAsFile() {
    const file = snippetFile({
      name: props.name,
      content: props.content,
      isSecret: props.secret === true,
      lang: props.language
    })
    const refused = 'error' in file && { error: t(SNIPPET_FILE_ERROR_KEYS[file.error]) }
    if (await copyFile(refused || file)) {
      useDiffStore().showNotice(t('snippetEditorActions.copiedAsFile'))
    }
  }
  const shareSnippet = () =>
    useShareStore().shareSnippet({
      id: props.snippetId,
      name: props.name,
      content: props.content,
      language: props.language
    })
  const items = computed(() => {
    const off = !props.hasContent || props.secret
    return [
      ...(props.snippetId
        ? [{ action: 'history', label: t('snippetEditorActions.history'), icon: 'clock' }]
        : []),
      ...(props.language === 'mermaid' ? [{ ...repairItem(), disabled: !props.canRepair }] : []),
      ...(lan.isActive() && props.snippetId
        ? [{ action: 'share', label: t('lan.share.snippetMenu'), icon: 'send', disabled: off }]
        : []),
      ...(canCopyFile.value
        ? [
            {
              action: 'copy-file',
              label: t('snippetEditorActions.copyAsFile'),
              icon: 'clipboard',
              disabled: off
            }
          ]
        : []),
      {
        action: 'save-file',
        label: t('snippetEditorActions.saveAsFile'),
        icon: 'save',
        keys: `${MOD}+Alt+S`,
        disabled: off
      }
    ]
  })
  const EMITS = { repair: 'repair', history: 'history', 'save-file': 'saveAsFile' }
  const LOCAL = { 'copy-file': copyAsFile, share: shareSnippet }
  const onAction = (action) => (LOCAL[action] ? LOCAL[action]() : emit(EMITS[action]))
  return { items, onAction }
}
