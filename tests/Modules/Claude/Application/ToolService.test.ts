import { describe, expect, it } from 'vitest'
import { LibraryService } from '../../../../src/Modules/Claude/Application/LibraryService'
import { toolRunners } from '../../../../src/Modules/Claude/Application/toolRunners'
import { ToolService } from '../../../../src/Modules/Claude/Application/ToolService'
import { toolDefinitions } from '../../../../src/Modules/Claude/Domain/Protocol/toolDefinitions'
import { VOCABULARY, askingWith, differ, grantWith, libraryOf } from '../fakes'

const library = new LibraryService(
  libraryOf([{ id: 's1', name: 'Prod schema', language: 'sql', createdAt: 1, sealed: 'select 1' }])
)
const definitions = toolDefinitions(VOCABULARY.languages)
const tools = new ToolService(definitions, toolRunners({ library, differ, vocabulary: VOCABULARY }))
const textOf = (called: ReturnType<ToolService['call']>): string =>
  called.answer.content[0]?.text ?? ''

describe('ToolService', () => {
  it('tells a client only of the tools whose scope is on, without the scope', () => {
    expect(tools.toolsFor(grantWith('compare'))).toEqual([
      expect.objectContaining({ name: 'compare_texts' })
    ])
    expect(tools.toolsFor(grantWith('compare'))[0]).not.toHaveProperty('scope')
    expect(tools.toolsFor(grantWith())).toEqual([])
  })

  it('refuses a tool it does not have, and one whose scope is off', () => {
    const unknown = tools.call('toString', {}, askingWith(grantWith('snippets')))
    expect(unknown).toMatchObject({ answer: { isError: true }, touched: null })
    expect(textOf(unknown)).toBe('Unknown tool: toString')
    const off = tools.call('get_snippet', { id: 's1' }, askingWith(grantWith('diffs')))
    expect(off.answer.isError).toBe(true)
    expect(textOf(off)).toBe('This is turned off in DiffBro Settings → Integrations.')
  })

  it('answers a read with what it touched, by name only', () => {
    const called = tools.call('get_snippet', { id: 's1' }, askingWith(grantWith('snippets')))
    expect(called.touched).toBe('Prod schema')
    expect(JSON.parse(textOf(called))).toEqual({ name: 'Prod schema', content: 'select 1' })
    expect(called.answer.isError).toBeUndefined()
  })

  it('tells the client which argument was wrong, and touches nothing', () => {
    const called = tools.call('get_snippet', { id: 7 }, askingWith(grantWith('snippets')))
    expect(called).toMatchObject({ answer: { isError: true }, touched: null })
    expect(textOf(called)).toBe('id must be a string')
  })

  it('says so when a comparison is too long, or the inbox is full', () => {
    const asking = askingWith(grantWith('compare', 'proposeSnippets'), null)
    const long = tools.call('compare_texts', { left: 'too long', right: 'b' }, asking)
    expect(textOf(long)).toBe('Too many lines to compare here; open it in DiffBro')
    const full = tools.call('propose_snippet', { name: 'n', content: 'c' }, asking)
    expect(textOf(full)).toBe('The DiffBro inbox is full; ask the user to review it first.')
    expect(full.touched).toBe('n')
  })

  it('lets a fault that is not about the input through', () => {
    const broken = new ToolService(
      definitions,
      new Map([
        [
          'get_snippet',
          (): never => {
            throw new Error('disk')
          }
        ]
      ])
    )
    expect(() => broken.call('get_snippet', {}, askingWith(grantWith('snippets')))).toThrow('disk')
  })
})
