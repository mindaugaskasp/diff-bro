import { type ComputedRef, computed } from 'vue'
import { SNIPPET_FILE_ERROR_KEYS, snippetFile } from '../../../Modules/Clipboard/renderer'
import { t } from '../../../Shared/Ui/Locale/t'
import { MOD } from '../../../Shared/Ui/Keyboard/mod'
import { useCopyAsFile } from '../Clipboard/useCopyAsFile'
import { useDiffStore } from '../Comparison/useDiffStore'
import { useLanStore } from '../LAN/useLanStore'
import { useShareStore } from '../Sharing/useShareStore'

interface DocMenuProps {
  readonly name: string
  readonly content: string
  readonly language: string
  readonly snippetId?: string | null
  readonly ['secret']?: boolean
  readonly hasContent?: boolean
  readonly canRepair?: boolean
}

interface MenuRow {
  readonly action: string
  readonly label: string
  readonly icon: string
  readonly keys?: string
  readonly ['disabled']?: boolean
}

type DocEmit = (event: 'repair' | 'history' | 'saveAsFile') => void

const EMITS: Readonly<Record<string, 'repair' | 'history' | 'saveAsFile'>> = {
  repair: 'repair',
  history: 'history',
  'save-file': 'saveAsFile'
}

function documentRows(props: DocMenuProps): MenuRow[] {
  return [
    ...(props.snippetId
      ? [{ action: 'history', label: t('snippetEditorActions.history'), icon: 'clock' }]
      : []),
    ...(props.language === 'mermaid'
      ? [
          {
            action: 'repair',
            label: t('snippetEditorActions.repair'),
            icon: 'wrench',
            disabled: props.canRepair !== true
          }
        ]
      : [])
  ]
}

// What hands the text on is off for an empty or secret snippet.
function fileRows(props: DocMenuProps, canCopyFile: boolean): MenuRow[] {
  const isOff = props.hasContent !== true || props.secret === true
  const isOnPeers = useLanStore().isActive() && Boolean(props.snippetId)
  return [
    ...(isOnPeers
      ? [{ action: 'share', label: t('lan.share.snippetMenu'), icon: 'send', disabled: isOff }]
      : []),
    ...(canCopyFile
      ? [
          {
            action: 'copy-file',
            label: t('snippetEditorActions.copyAsFile'),
            icon: 'clipboard',
            disabled: isOff
          }
        ]
      : []),
    {
      action: 'save-file',
      label: t('snippetEditorActions.saveAsFile'),
      icon: 'save',
      keys: `${MOD}+Alt+S`,
      disabled: isOff
    }
  ]
}

function localActionsOf(
  props: DocMenuProps,
  copyFile: ReturnType<typeof useCopyAsFile>['copyFile']
): Readonly<Record<string, () => unknown>> {
  return {
    ['copy-file']: async (): Promise<void> => {
      const file = snippetFile({
        name: props.name,
        content: props.content,
        isSecret: props.secret === true,
        lang: props.language
      })
      const outcome = await copyFile(
        'error' in file ? { error: t(SNIPPET_FILE_ERROR_KEYS[file.error]) } : file
      )
      if (outcome === 'copied') useDiffStore().showNotice(t('snippetEditorActions.copiedAsFile'))
    },
    share: (): void => {
      useShareStore().shareSnippet({
        id: props.snippetId,
        name: props.name,
        content: props.content,
        language: props.language
      })
    }
  }
}

// The snippet document's More menu: what it offers, and what each does.
export function useSnippetDocMenu(
  props: DocMenuProps,
  emit: DocEmit
): { items: ComputedRef<MenuRow[]>; onAction: (action: string) => Promise<void> } {
  const { supported: canCopyFile, copyFile } = useCopyAsFile()
  const actions: Readonly<Record<string, () => unknown>> = {
    ...Object.fromEntries(
      Object.entries(EMITS).map(([action, event]) => [
        action,
        (): void => {
          emit(event)
        }
      ])
    ),
    ...localActionsOf(props, copyFile)
  }
  return {
    items: computed(() => [...documentRows(props), ...fileRows(props, canCopyFile.value)]),
    onAction: async (action): Promise<void> => {
      await actions[action]?.()
    }
  }
}
