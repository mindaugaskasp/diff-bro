import { describe, expect, it } from 'vitest'
import { flattenCommands } from '../../../../src/App/RendererProcess/Command/flattenCommands'

const noop = (): void => undefined

describe('flattenCommands', () => {
  it('names a leaf with no label by its submenu alone', () => {
    const [top, nested] = flattenCommands([
      {
        id: 'edit',
        label: 'Edit',
        items: [{ run: noop }, { label: 'Copy', items: [{ run: noop }] }]
      }
    ])
    expect(top?.name).toBe('')
    expect(nested?.name).toBe('Copy · ')
  })

  it('carries the aliases of a leaf, and none for a leaf without', () => {
    const commands = flattenCommands([
      {
        id: 'tools',
        label: 'Tools',
        items: [
          { label: 'JWT', aliases: ['JWT Decode'], run: noop },
          { label: 'JSON', run: noop }
        ]
      }
    ])
    expect(commands.map((command) => command.aliases)).toEqual([['JWT Decode'], []])
  })
})
