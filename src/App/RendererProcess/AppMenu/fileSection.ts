import { MOD } from '../../../Shared/Ui/Keyboard/mod'
import { t } from '../../../Shared/Ui/Locale/t'
import type { Dispatch } from './AppMenuEntry'
import { menuEntry } from './menuEntry'
import { SEPARATOR } from './separator'
import type { AppMenuSection } from './AppMenuSection'

const transfers = (dispatch: Dispatch): AppMenuSection['items'] => [
  {
    label: t('menu.file.import'),
    items: [
      menuEntry(dispatch, {
        key: 'menu.file.importShared',
        action: 'import-shared',
        keys: `${MOD}+I`
      }),
      menuEntry(dispatch, { key: 'menu.file.importSnippets', action: 'import-snippets' })
    ]
  },
  {
    label: t('menu.file.export'),
    items: [
      menuEntry(dispatch, { key: 'menu.file.exportHtml', action: 'export-html' }),
      menuEntry(dispatch, { key: 'menu.file.exportImage', action: 'export-image' }),
      menuEntry(dispatch, {
        key: 'menu.file.exportSnippetFile',
        action: 'save-snippet-as-file',
        keys: `${MOD}+Alt+S`
      }),
      menuEntry(dispatch, { key: 'menu.file.exportAllSnippets', action: 'export-snippets' })
    ]
  }
]

const tabEntries = (dispatch: Dispatch): AppMenuSection['items'] => [
  menuEntry(dispatch, {
    key: 'menu.file.newComparison',
    action: 'tab-new',
    keys: `${MOD}+Shift+T`
  }),
  menuEntry(dispatch, { key: 'menu.file.newSnippet', action: 'open-new-snippet' }),
  menuEntry(dispatch, {
    key: 'menu.file.closeComparison',
    action: 'tab-close',
    keys: `${MOD}+Shift+W`
  })
]

export const fileSection = (dispatch: Dispatch): AppMenuSection => ({
  id: 'file',
  label: t('menu.file.title'),
  items: [
    menuEntry(dispatch, { key: 'menu.file.openLeft', action: 'open-left', keys: `${MOD}+1` }),
    menuEntry(dispatch, { key: 'menu.file.openRight', action: 'open-right', keys: `${MOD}+2` }),
    menuEntry(dispatch, {
      key: 'menu.file.openAsSnippet',
      action: 'open-file-as-snippet',
      keys: `${MOD}+O`
    }),
    SEPARATOR,
    menuEntry(dispatch, { key: 'menu.file.save', action: 'save', keys: `${MOD}+S` }),
    menuEntry(dispatch, { key: 'menu.file.share', action: 'share-current', keys: `${MOD}+E` }),
    ...transfers(dispatch),
    SEPARATOR,
    ...tabEntries(dispatch),
    SEPARATOR,
    menuEntry(dispatch, { key: 'menu.file.settings', action: 'settings', keys: `${MOD}+,` }),
    SEPARATOR,
    {
      label: t('menu.file.exit'),
      ['paletteHidden']: true,
      run: (): void => {
        void window.api.quit()
      }
    }
  ]
})
