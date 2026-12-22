import { TOOLS, toolAliases } from '../../../Modules/TextTools/renderer'
import { MOD } from '../../../Shared/Ui/Keyboard/mod'
import { t } from '../../../Shared/Ui/Locale/t'
import type { AppMenuEntry, Dispatch } from './AppMenuEntry'
import { menuEntry } from './menuEntry'
import { SEPARATOR } from './separator'
import type { AppMenuSection } from './AppMenuSection'

type Tool = (typeof TOOLS)[number]

// The Tools panel's job groups, as the native menu groups them.
const GROUPS: readonly (readonly [string, readonly string[]])[] = [
  ['menu.tools.encode', ['base64', 'url']],
  ['menu.tools.format', ['json', 'xml', 'lines']],
  ['menu.tools.generate', ['uuid', 'epoch', 'hash']],
  ['menu.tools.inspect', ['jwt', 'regex']],
  ['menu.tools.secure', ['crypt']]
]

const STROKES: ReadonlyMap<string, string> = new Map([
  ['base64', 'B'],
  ['json', 'J'],
  ['xml', 'M'],
  ['lines', 'R'],
  ['uuid', 'U'],
  ['crypt', 'X']
])

// Named from the registry, so a menu row cannot say something its tile does not.
const toolEntry =
  (dispatch: Dispatch) =>
  (tool: Tool): AppMenuEntry => {
    const stroke = STROKES.get(tool.id)
    return {
      label: t(tool.nameKey),
      aliases: toolAliases(tool, t),
      ...(stroke === undefined ? {} : { keys: `${MOD}+Shift+${stroke}` }),
      run: (): void => {
        dispatch(tool.action)
      }
    }
  }

export const toolsSection = (dispatch: Dispatch): AppMenuSection => ({
  id: 'tools',
  label: t('menu.tools.title'),
  items: [
    {
      ...menuEntry(dispatch, { key: 'menu.tools.search', action: 'tools-palette' }),
      ['paletteHidden']: true
    },
    SEPARATOR,
    ...GROUPS.map(([key, ids]) => ({
      label: t(key),
      items: TOOLS.filter((tool) => ids.includes(tool.id)).map(toolEntry(dispatch))
    }))
  ]
})
