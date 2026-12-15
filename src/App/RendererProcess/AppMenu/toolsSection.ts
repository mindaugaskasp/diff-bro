import { MOD } from '../../../Shared/Ui/Keyboard/mod'
import { t } from '../../../Shared/Ui/Locale/t'
import type { AppMenuSection, Dispatch } from './AppMenuEntry'
import { menuEntry } from './menuEntry'

type Tool = readonly [key: string, action: string, stroke?: string]

// The Tools panel's job groups, as the native menu groups them.
const GROUPS: readonly (readonly [string, readonly Tool[]])[] = [
  [
    'menu.tools.encode',
    [
      ['menu.tools.base64', 'tools-base64', 'B'],
      ['menu.tools.url', 'tools-url']
    ]
  ],
  [
    'menu.tools.format',
    [
      ['menu.tools.json', 'tools-json', 'J'],
      ['menu.tools.xml', 'tools-xml', 'M'],
      ['menu.tools.lines', 'tools-lines', 'R']
    ]
  ],
  [
    'menu.tools.generate',
    [
      ['menu.tools.uuid', 'tools-uuid', 'U'],
      ['menu.tools.epoch', 'tools-epoch'],
      ['menu.tools.checksum', 'tools-hash']
    ]
  ],
  [
    'menu.tools.inspect',
    [
      ['menu.tools.jwt', 'tools-jwt'],
      ['menu.tools.regex', 'tools-regex']
    ]
  ],
  ['menu.tools.secure', [['menu.tools.encryptDecrypt', 'tools-crypt', 'X']]]
]

const toolEntry =
  (dispatch: Dispatch) =>
  ([key, action, stroke]: Tool): ReturnType<typeof menuEntry> =>
    stroke === undefined
      ? menuEntry(dispatch, { key, action })
      : menuEntry(dispatch, { key, action, keys: `${MOD}+Shift+${stroke}` })

export const toolsSection = (dispatch: Dispatch): AppMenuSection => ({
  id: 'tools',
  label: t('menu.tools.title'),
  items: GROUPS.map(([key, tools]) => ({ label: t(key), items: tools.map(toolEntry(dispatch)) }))
})
