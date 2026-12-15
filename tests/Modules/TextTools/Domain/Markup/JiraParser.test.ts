import { describe, expect, it } from 'vitest'
import { JiraParser } from '../../../../../src/Modules/TextTools/Domain/Markup/JiraParser'

const parse = (source: string): unknown => new JiraParser(source).parse()
const text = (content: string): unknown => ({ type: 'text', text: content })

describe('JiraParser', () => {
  it('reads a heading, a paragraph and a list in turn', () => {
    expect(parse('h1. Title\nbody\n# one\n## two')).toEqual([
      { type: 'heading', level: 1, inlines: [text('Title')] },
      { type: 'paragraph', lines: [[text('body')]] },
      {
        type: 'list',
        isOrdered: true,
        items: [
          { depth: 1, inlines: [text('one')] },
          { depth: 2, inlines: [text('two')] }
        ]
      }
    ])
  })

  it('parses what a quote fences with a parser of its own', () => {
    expect(parse('{quote}\nh2. In\n{quote}\nout')).toEqual([
      { type: 'quote', children: [{ type: 'heading', level: 2, inlines: [text('In')] }] },
      { type: 'paragraph', lines: [[text('out')]] }
    ])
  })

  it('keeps the text before a closer that shares its line', () => {
    expect(parse('{code}\na\nb{code}')).toEqual([{ type: 'code', code: 'a\nb' }])
  })

  it('reads a table row by row', () => {
    expect(parse('||H||\n|c|')).toEqual([
      { type: 'table', align: [], head: [[text('H')]], rows: [[[text('c')]]] }
    ])
  })
})
