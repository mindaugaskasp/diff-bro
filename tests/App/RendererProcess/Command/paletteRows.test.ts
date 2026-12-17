import { describe, expect, it, vi } from 'vitest'
import type { PaletteCommand } from '../../../../src/App/RendererProcess/Command/flattenCommands'
import { paletteRows } from '../../../../src/App/RendererProcess/Command/paletteRows'
import { TOOLS } from '../../../../src/Modules/TextTools/renderer'

const ENGLISH: Readonly<Record<string, string>> = {
  'tools.json.name': 'JSON',
  'tools.jwt.name': 'JWT',
  'tools.alias.jwt': 'JWT Decode'
}
const translate = (key: string): string => ENGLISH[key] ?? `<${key}>`

function command(name: string, keys = ''): PaletteCommand {
  return { name, group: 'File', keys, aliases: [], run: vi.fn() }
}

type Source = Parameters<typeof paletteRows>[1]

function source(overrides: Partial<Source> = {}): Source {
  return {
    isTools: false,
    commands: [command('Save', '⌘S'), command('Open Left'), command('Export · Diff as HTML…')],
    recentTools: [],
    translate,
    dispatch: vi.fn<(action: string) => void>(),
    ...overrides
  }
}

describe('the command palette rows', () => {
  it('lists every command in menu order before anything is typed', () => {
    const rows = paletteRows('', source())
    expect(rows.map((row) => row.name)).toEqual(['Save', 'Open Left', 'Export · Diff as HTML…'])
    expect(rows[0]).toMatchObject({ key: 'FileSave', group: 'File', keys: '⌘S', section: 'File' })
    expect(rows.slice(1).map((row) => row.section)).toEqual(['', ''])
  })

  it('names each menu once, over its first command', () => {
    const edit = { ...command('Swap Sides'), group: 'Edit' }
    const rows = paletteRows('', source({ commands: [command('Save'), command('Share'), edit] }))
    expect(rows.map((row) => row.section)).toEqual(['File', '', 'Edit'])
  })

  it('ranks a typed query flat, with no menu over any row', () => {
    const rows = paletteRows('s', source({ commands: [command('Save'), command('Share')] }))
    expect(rows.map((row) => row.section)).toEqual(['', ''])
  })

  it('ranks the commands a query finds, a name that starts with it first', () => {
    const rows = paletteRows('le', source({ commands: [command('Toggle'), command('Left')] }))
    expect(rows.map((row) => row.name)).toEqual(['Left', 'Toggle'])
  })

  it('runs a chosen command itself', () => {
    const save = command('Save')
    const [row] = paletteRows('save', source({ commands: [save] }))
    row?.choose()
    expect(save.run).toHaveBeenCalledOnce()
  })

  it('shows every tool under All tools, the label on the first row only, with none recent', () => {
    const rows = paletteRows('', source({ isTools: true }))
    expect(rows).toHaveLength(TOOLS.length)
    expect(rows[0]?.section).toBe('<tools.section.all>')
    expect(rows.slice(1).every((row) => row.section === '')).toBe(true)
  })

  it('puts the recent tools above the rest', () => {
    const rows = paletteRows('', source({ isTools: true, recentTools: ['jwt'] }))
    expect(rows[0]).toMatchObject({ name: 'JWT', section: '<tools.section.recent>' })
    expect(rows[1]?.section).toBe('<tools.section.other>')
  })

  it('ranks the plain registry by its translated names once typed into', () => {
    const rows = paletteRows('json', source({ isTools: true, recentTools: ['json'] }))
    expect(rows.map((row) => row.name)).toEqual(['JSON'])
    expect(rows[0]).toMatchObject({
      key: 'jsonJSON',
      icon: 'braces',
      kind: '<tools.json.kind>',
      group: '',
      keys: '',
      section: ''
    })
  })

  it('finds a tool by its longer name and shows the short one', () => {
    const rows = paletteRows('decode', source({ isTools: true }))
    expect(rows.map((row) => [row.name, row.aliases])).toEqual([['JWT', ['JWT Decode']]])
  })

  it('finds a command by an alias its menu entry carries', () => {
    const jwt = { ...command('Inspect · JWT'), aliases: ['JWT Decode'] }
    const rows = paletteRows('jwt decode', source({ commands: [command('Save…'), jwt] }))
    expect(rows.map((row) => row.name)).toEqual(['Inspect · JWT'])
  })

  it('treats a query of spaces as none', () => {
    expect(paletteRows('  ', source({ isTools: true }))).toHaveLength(TOOLS.length)
  })

  it("dispatches a chosen tool's action", () => {
    const dispatch = vi.fn<(action: string) => void>()
    const [row] = paletteRows('json', source({ isTools: true, dispatch }))
    row?.choose()
    expect(dispatch).toHaveBeenCalledWith('tools-json')
  })
})
