import { isSnippetTab } from '../../../Modules/Tabs/renderer'
import type { CommandRow } from './CommandRow'
import type { CommandStores } from './CommandStores'
import { openRouteFor } from '../Comparison/openRouteFor'
import { saveTabAsFile } from '../Clipboard/saveTabAsFile'

export const TAB_COMMANDS: readonly CommandRow[] = [
  // Save means what is in front: with a snippet there, the snippet.
  {
    action: 'save',
    run: ({ diff, tabs, ui: shell }: CommandStores): void => {
      if (isSnippetTab(tabs.activeTab)) shell.requestSnippetSave()
      else if (diff.hasUnsavedWork()) diff.$patch({ showSaveDialog: true })
    }
  },
  {
    action: 'save-snippet-as-file',
    run: ({ tabs }: CommandStores): void => {
      if (tabs.activeId !== null) void saveTabAsFile(tabs.activeId)
    }
  },
  {
    action: 'open-file-as-snippet',
    run: ({ diff, tabs, openWith }: CommandStores): void => {
      void openRouteFor({ diff, tabs, openWith }).openFileAsSnippet()
    }
  },
  {
    action: 'export-image',
    run: ({ imageExport }: CommandStores): void => {
      void imageExport.exportCurrent()
    }
  },
  {
    action: 'tab-new',
    run: ({ tabs }: CommandStores): void => {
      tabs.newUntitledTab()
    }
  },
  {
    action: 'open-new-snippet',
    run: ({ snippets }: CommandStores): void => {
      snippets.$patch({ editingSnippet: { id: null } })
    }
  },
  {
    action: 'tab-next',
    run: ({ tabs }: CommandStores): void => {
      tabs.step(1)
    }
  },
  {
    action: 'tab-prev',
    run: ({ tabs }: CommandStores): void => {
      tabs.step(-1)
    }
  },
  {
    action: 'tab-close',
    run: ({ tabs }: CommandStores): void => {
      tabs.requestActiveClose()
    }
  },
  {
    action: 'export-snippets',
    run: ({ snippets }: CommandStores): void => {
      snippets.askExport({ ['all']: true })
    }
  }
]
