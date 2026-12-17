import { describe, expect, it } from 'vitest'
import { rankedMatches } from '../../../src/Shared/Ui/Search/rankedMatches'
import { flattenCommands } from './commandsSubject'

const noop = (): void => undefined
const MENUS = [
  {
    label: 'File',
    items: [
      { label: 'Open Left', keys: 'Ctrl+1', run: noop },
      { sep: true },
      { label: 'Reset Zoom', paletteHidden: true, run: noop },
      { label: 'Quit', run: noop }
    ]
  },
  {
    label: 'Tools',
    items: [
      { label: 'JSON', items: [{ label: 'Format / Validate', keys: 'Ctrl+Shift+J', run: noop }] },
      { label: 'JWT', aliases: ['JWT Decode'], run: noop }
    ]
  }
]

describe('flattenCommands', () => {
  it('tolerates an empty or missing menu tree, and a menu with no items', () => {
    expect(flattenCommands([])).toEqual([])
    expect(flattenCommands(undefined)).toEqual([])
    expect(flattenCommands(null)).toEqual([])
    expect(flattenCommands([{ label: 'Empty' }])).toEqual([])
  })

  it('drops separators, hidden entries and entries that run nothing', () => {
    const names = flattenCommands([
      {
        label: 'Help',
        items: [
          { label: 'Diff Bro v1', info: true },
          { sep: true, label: 'Separator', run: noop },
          { label: 'Hidden', paletteHidden: true, run: noop },
          { label: 'Hidden group', paletteHidden: true, items: [{ label: 'Inside', run: noop }] },
          { label: 'Not a function', run: 'nope' },
          { label: 'Kept', run: noop }
        ]
      }
    ]).map((command) => command.name)
    expect(names).toEqual(['Kept'])
  })

  it('keeps runnable leaves in menu order', () => {
    expect(flattenCommands(MENUS).map((command) => command.name)).toEqual([
      'Open Left',
      'Quit',
      'JSON · Format / Validate',
      'JWT'
    ])
  })

  it('folds every submenu label into its leaf, however deep, under its top-level group', () => {
    const [command] = flattenCommands([
      {
        label: 'View',
        items: [{ label: 'Zoom', items: [{ label: 'Steps', items: [{ label: 'In', run: noop }] }] }]
      }
    ])
    expect(command).toMatchObject({ name: 'Zoom · Steps · In', group: 'View', keys: '' })
  })

  it('carries a leaf’s keys and its run', () => {
    const json = flattenCommands(MENUS).find((command) => command.name.startsWith('JSON'))
    expect(json).toEqual({
      name: 'JSON · Format / Validate',
      group: 'Tools',
      keys: 'Ctrl+Shift+J',
      aliases: [],
      run: noop
    })
  })

  it('writes no keys as an empty string', () => {
    expect(flattenCommands(MENUS).find((command) => command.name === 'Quit')?.keys).toBe('')
  })

  it('reads a submenu as one even when it could run', () => {
    const names = flattenCommands([
      {
        label: 'Edit',
        items: [{ label: 'Copy', run: noop, items: [{ label: 'Left', run: noop }] }]
      }
    ]).map((command) => command.name)
    expect(names).toEqual(['Copy · Left'])
  })

  it('reads an entry whose items are not a list as a leaf', () => {
    const names = flattenCommands([
      { label: 'Edit', items: [{ label: 'Odd', items: 'x', run: noop }] }
    ]).map((command) => command.name)
    expect(names).toEqual(['Odd'])
  })

  it('is searchable by its folded name through the shared ranking', () => {
    const commands = flattenCommands(MENUS)
    expect(rankedMatches('json', commands).map((command) => command.name)).toEqual([
      'JSON · Format / Validate'
    ])
    expect(rankedMatches('decode', commands).map((command) => command.name)).toEqual(['JWT'])
    expect(rankedMatches('', commands)).toHaveLength(4)
  })
})
