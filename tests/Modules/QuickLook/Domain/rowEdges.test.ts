import { describe, expect, it } from 'vitest'
import { convertRows } from '../../../../src/Modules/QuickLook/Domain/convertRows'
import { snippetRows } from '../../../../src/Modules/QuickLook/Domain/snippetRows'

const JSON_TOOL = { nameKey: 'tools.json.name', icon: 'braces', kindKey: 'tools.kind.format' }
const library = { languageOf: (): string => 'json', isSecret: (): boolean => false }

describe('a snippet the library holds with no id or no date', () => {
  it('is a row with an empty id, and sorts as the oldest', () => {
    const rows = snippetRows(
      [
        { name: 'first undated' },
        { id: 'b', name: 'dated', createdAt: 5 },
        { name: 'second undated' }
      ],
      library
    )
    expect(rows.map((row) => [row.id, row.name])).toEqual([
      ['b', 'dated'],
      ['', 'first undated'],
      ['', 'second undated']
    ])
  })
})

describe('a tool its own module has not', () => {
  it('is left out of the launcher', () => {
    const rows = convertRows({
      translate: (key) => key,
      toolOf: (id) =>
        id === 'json'
          ? { ...JSON_TOOL, hue: 'format', groupKey: 'g.format', aliases: ['JSON Format'] }
          : undefined
    })
    expect(rows.map((row) => [row.id, row.icon, row.action, row.hue, row.groupKey])).toEqual([
      ['json', 'braces', 'tools.kind.format', 'format', 'g.format']
    ])
    expect(rows.map((row) => [row.name, row.aliases])).toEqual([
      ['tools.json.name', ['JSON Format']]
    ])
  })
})
