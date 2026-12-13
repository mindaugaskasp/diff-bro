import { tabContents } from '../../../Modules/Tabs/renderer'
import { onBeforeUnmount } from 'vue'
import { useTabsStore } from '../../../App/Renderer/useTabsStore'
import { saveTabAsFile } from '../../../App/Renderer/saveTabAsFile'

/**
 * Registers a mounted snippet document for as long as it lives. The snippet id
 * rides along only while the tab matches what is saved, so the side stays live.
 * @param {{ id: string, title?: string }} tab
 * @param {{ name: import('vue').Ref<string>, content: import('vue').Ref<string>,
 *   language: import('vue').Ref<string>, secret: import('vue').Ref<boolean> }} draft
 * @param {{ id: string|null }} editing
 */
export function useTabContent(tab, { name, content, language, secret }, editing) {
  const tabs = useTabsStore()
  tabContents.register(
    tab.id,
    () => ({
      name: name.value.trim() || tab.title || '',
      content: content.value,
      language: language.value,
      isSecret: secret.value,
      snippetId: editing.id && !tabs.isUnsaved(tab) ? editing.id : null
    }),
    (text) => (content.value = text)
  )
  onBeforeUnmount(() => tabContents.unregister(tab.id))
  return { saveAsFile: () => saveTabAsFile(tab.id) }
}
