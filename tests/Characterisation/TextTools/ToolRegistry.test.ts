import { describe, expect, it } from 'vitest'
import { ICONS } from '../../../src/Shared/Ui/Icons/icons'
import { createTranslator } from '../../../src/Shared/I18n/createTranslator'
import {
  MAX_RECENT_TOOLS,
  TOOLS,
  TOOL_DIALOG_KEY,
  TOOL_DIALOG_SIZE,
  TOOL_GROUPS,
  type Tool,
  namedTools,
  noteRecent,
  recentTools,
  toolById,
  toolHue,
  toolPaletteItems,
  toolRows,
  toolSections,
  toolTileGroups
} from './subject'

const translate = createTranslator('en')

const REGISTRY_ORDER = [
  'base64',
  'json',
  'xml',
  'uuid',
  'jwt',
  'epoch',
  'url',
  'lines',
  'hash',
  'regex',
  'crypt',
  'patch'
]

const idsOf = (tools: readonly { readonly id: string }[]): string[] => tools.map((tool) => tool.id)
const without = (...dropped: readonly string[]): string[] =>
  REGISTRY_ORDER.filter((id) => !dropped.includes(id))

describe('the tool registry', () => {
  it('lists twelve tools in a fixed order', () => {
    expect(idsOf(TOOLS)).toEqual(REGISTRY_ORDER)
  })

  it('describes every tool in full', () => {
    for (const tool of TOOLS) {
      expect(translate(tool.nameKey), tool.id).not.toBe(tool.nameKey)
      expect(translate(tool.kindKey), tool.id).not.toBe(tool.kindKey)
      expect(translate(tool.descKey), tool.id).not.toBe(tool.descKey)
      expect(tool.nameKey).toBe(`tools.${tool.id}.name`)
      expect(tool.kindKey).toBe(`tools.${tool.id}.kind`)
      expect(tool.descKey).toBe(`tools.${tool.id}.desc`)
      expect(Reflect.get(ICONS, tool.icon), `${tool.id} → ${tool.icon}`).toBeDefined()
    }
  })

  it('opens each tool through its own menu action', () => {
    expect(TOOLS.map((tool) => tool.action)).toEqual([
      ...without('patch').map((id) => `tools-${id}`),
      'apply-patch'
    ])
    expect(TOOLS.map((tool) => tool.icon)).toEqual([
      'binary',
      'braces',
      'code',
      'hash',
      'shield-check',
      'clock',
      'link',
      'list',
      'fingerprint',
      'regex',
      'lock',
      'file'
    ])
  })

  it('calls only the epoch tool a converter', () => {
    expect(idsOf(TOOLS.filter((tool) => translate(tool.kindKey) === 'Convert'))).toEqual(['epoch'])
  })

  it('finds a tool by id and nothing for an unknown one', () => {
    expect(toolById('json')).toEqual({
      id: 'json',
      nameKey: 'tools.json.name',
      icon: 'braces',
      kindKey: 'tools.json.kind',
      descKey: 'tools.json.desc',
      action: 'tools-json'
    })
    expect(toolById('nope')).toBeUndefined()
    expect(toolById('toString')).toBeUndefined()
  })

  it('opens every tool at one size, remembered under one key', () => {
    expect(TOOL_DIALOG_SIZE).toEqual({ width: 720, height: 540 })
    expect(TOOL_DIALOG_KEY).toBe('tool')
  })

  it('names a row through the translator it is given', () => {
    const [named] = namedTools(
      [TOOLS[1]].filter((tool): tool is Tool => tool !== undefined),
      (key) => key.toUpperCase()
    )
    expect(named).toEqual({ ...toolById('json'), name: 'TOOLS.JSON.NAME', kind: 'TOOLS.JSON.KIND' })
    expect(namedTools([], translate)).toEqual([])
  })
})

describe('recent tools', () => {
  it('has none for missing or empty ids', () => {
    expect(recentTools(undefined)).toEqual([])
    expect(recentTools([])).toEqual([])
    expect(noteRecent(undefined, 'nope')).toEqual([])
    expect(noteRecent(undefined, 'json')).toEqual(['json'])
  })

  it('drops ids the registry no longer has, and repeats', () => {
    expect(idsOf(recentTools(['json', 'gone', 'uuid', 'json', 'toString']))).toEqual([
      'json',
      'uuid'
    ])
  })

  it('ignores an unknown tool but still caps what it returns', () => {
    expect(noteRecent(['json'], 'nope')).toEqual(['json'])
    expect(noteRecent(REGISTRY_ORDER, 'nope')).toEqual(REGISTRY_ORDER.slice(0, MAX_RECENT_TOOLS))
  })

  it('keeps the most recent first', () => {
    expect(idsOf(recentTools(['uuid', 'json']))).toEqual(['uuid', 'json'])
    expect(noteRecent(['json', 'uuid'], 'xml')).toEqual(['xml', 'json', 'uuid'])
    expect(noteRecent(['json', 'uuid', 'xml'], 'xml')).toEqual(['xml', 'json', 'uuid'])
  })

  it('remembers nine', () => {
    expect(MAX_RECENT_TOOLS).toBe(9)
    expect(idsOf(recentTools(REGISTRY_ORDER))).toEqual(REGISTRY_ORDER.slice(0, 9))
    expect(noteRecent(without('epoch').slice(0, 9), 'epoch')).toEqual([
      'epoch',
      ...without('epoch').slice(0, 8)
    ])
  })

  it('takes a smaller limit from a surface with less room', () => {
    expect(idsOf(recentTools(['uuid', 'gone', 'json', 'xml'], 2))).toEqual(['uuid', 'json'])
    expect(idsOf(recentTools(['uuid', 'json'], 5))).toEqual(['uuid', 'json'])
  })
})

describe('tool rows', () => {
  it('is registry order with nothing pinned', () => {
    expect(idsOf(toolRows([]))).toEqual(REGISTRY_ORDER)
    expect(idsOf(toolRows(undefined))).toEqual(REGISTRY_ORDER)
    expect(toolRows([]).some((row) => row.isPinned)).toBe(false)
  })

  it('ignores a pinned id that is no longer a tool', () => {
    expect(idsOf(toolRows(['gone', 'json']))).toEqual(['json', ...without('json')])
    expect(toolRows(['gone']).some((row) => row.isPinned)).toBe(false)
  })

  it('puts pinned tools first, both groups in registry order', () => {
    expect(idsOf(toolRows(['uuid', 'json']))).toEqual(['json', 'uuid', ...without('json', 'uuid')])
  })

  it.each([[['json', 'regex', 'uuid']], [['regex', 'uuid', 'json']], [['json', 'uuid', 'regex']]])(
    'is unchanged by pinning in the order %j',
    (pins) => {
      expect(idsOf(toolRows(pins))).toEqual([
        'json',
        'uuid',
        'regex',
        ...without('json', 'uuid', 'regex')
      ])
    }
  )

  it('marks which rows are pinned and keeps the rest of the tool', () => {
    const rows = toolRows(['json'])
    expect(rows[0]).toEqual({ ...toolById('json'), isPinned: true })
    expect(rows[1]).toEqual({ ...toolById('base64'), isPinned: false })
    expect(rows).toHaveLength(12)
  })

  it('takes a limit, pins first', () => {
    expect(idsOf(toolRows(['regex'], 3))).toEqual(['regex', 'base64', 'json'])
  })

  it('does not change the registry', () => {
    toolRows(['json'])
    toolPaletteItems(['uuid'])
    expect(TOOLS.every((tool) => Object.keys(tool).length === 6)).toBe(true)
  })
})

describe('the tools palette', () => {
  it('is one section when nothing is recent', () => {
    expect(toolSections([])).toEqual([{ labelKey: 'tools.section.all', items: TOOLS }])
    expect(toolSections(undefined)).toHaveLength(1)
    expect(toolSections(['gone'])).toHaveLength(1)
    expect(translate('tools.section.all')).toBe('All tools')
  })

  it('puts recent tools first and lists each tool once', () => {
    const sections = toolSections(['uuid', 'json'])
    expect(sections.map((section) => section.labelKey)).toEqual([
      'tools.section.recent',
      'tools.section.other'
    ])
    expect(sections.map((section) => translate(section.labelKey))).toEqual([
      'Recent',
      'Other tools'
    ])
    expect(sections.map((section) => idsOf(section.items))).toEqual([
      ['uuid', 'json'],
      without('uuid', 'json')
    ])
  })

  it('flattens to one list, labelling the row that opens each section', () => {
    const rows = toolPaletteItems(['uuid', 'json'])
    expect(idsOf(rows)).toEqual(['uuid', 'json', ...without('uuid', 'json')])
    expect(rows.map((row) => row.sectionKey)).toEqual([
      'tools.section.recent',
      '',
      'tools.section.other',
      ...without('uuid', 'json', 'base64').map(() => '')
    ])
    expect(rows[0]).toEqual({ ...toolById('uuid'), sectionKey: 'tools.section.recent' })
  })

  it('is every tool once when nothing is recent', () => {
    const rows = toolPaletteItems([])
    expect(idsOf(rows)).toEqual(REGISTRY_ORDER)
    expect(rows.map((row) => row.sectionKey)).toEqual([
      'tools.section.all',
      ...REGISTRY_ORDER.slice(1).map(() => '')
    ])
  })
})

describe('tool groups', () => {
  const everyTool = REGISTRY_ORDER.map((id) => ({ id }))

  it('puts every tool in exactly one group', () => {
    expect(TOOL_GROUPS).toEqual([
      { hue: 'encode', labelKey: 'toolGroups.encode', ids: ['base64', 'url'] },
      { hue: 'format', labelKey: 'toolGroups.format', ids: ['json', 'xml', 'lines'] },
      { hue: 'generate', labelKey: 'toolGroups.generate', ids: ['uuid', 'epoch', 'hash'] },
      { hue: 'inspect', labelKey: 'toolGroups.inspect', ids: ['jwt', 'regex'] },
      { hue: 'secure', labelKey: 'toolGroups.secure', ids: ['crypt', 'patch'] }
    ])
    expect(TOOL_GROUPS.flatMap((group) => group.ids).toSorted()).toEqual(REGISTRY_ORDER.toSorted())
    for (const group of TOOL_GROUPS) {
      expect(translate(group.labelKey), group.hue).not.toBe(group.labelKey)
    }
    expect(translate('toolGroups.pinned')).not.toBe('toolGroups.pinned')
  })

  it('gives a tool the hue of its group, and an unknown one the format hue', () => {
    expect(toolHue('jwt')).toBe('inspect')
    expect(toolHue('base64')).toBe('encode')
    expect(toolHue('patch')).toBe('secure')
    expect(toolHue('nope')).toBe('format')
  })

  it('has no pinned group when nothing is pinned', () => {
    expect(toolTileGroups(everyTool, [])).toEqual(
      TOOL_GROUPS.map((group) => ({
        key: group.hue,
        labelKey: group.labelKey,
        tools: group.ids.map((id) => ({ id }))
      }))
    )
  })

  it('drops the groups a search emptied, the pinned one included', () => {
    expect(toolTileGroups([{ id: 'uuid' }], ['regex'])).toEqual([
      { key: 'generate', labelKey: 'toolGroups.generate', tools: [{ id: 'uuid' }] }
    ])
    expect(toolTileGroups([], ['regex'])).toEqual([])
  })

  it('leads with the pinned tools in pin order, taken out of their groups', () => {
    const groups = toolTileGroups(everyTool, ['regex', 'base64', 'jwt'])
    expect(groups.map((group) => [group.key, idsOf(group.tools)])).toEqual([
      ['pinned', ['regex', 'base64', 'jwt']],
      ['encode', ['url']],
      ['format', ['json', 'xml', 'lines']],
      ['generate', ['uuid', 'epoch', 'hash']],
      ['secure', ['crypt', 'patch']]
    ])
    expect(groups[0]?.labelKey).toBe('toolGroups.pinned')
  })

  it('keeps whatever else a tool carries', () => {
    const [group] = toolTileGroups([{ id: 'uuid', name: 'UUID' }], [])
    expect(group?.tools).toEqual([{ id: 'uuid', name: 'UUID' }])
  })
})
