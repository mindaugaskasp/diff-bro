import { describe, expect, it } from 'vitest'
import { MarkdownParser } from '../../../../../src/Modules/TextTools/Domain/Markup/MarkdownParser'

const parse = (source: string): unknown => new MarkdownParser(source).parse()
const text = (content: string): unknown => ({ type: 'text', text: content })

describe('MarkdownParser', () => {
  it('reads a heading, a paragraph and a list in turn', () => {
    expect(parse('# Title\nbody\n1. one\n  2. two')).toEqual([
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

  it('parses what a quote holds with a parser of its own', () => {
    expect(parse('> ## In\nout')).toEqual([
      { type: 'quote', children: [{ type: 'heading', level: 2, inlines: [text('In')] }] },
      { type: 'paragraph', lines: [[text('out')]] }
    ])
  })

  it('closes a fence only with the characters that opened it', () => {
    expect(parse('~~~\n```\n~~~')).toEqual([{ type: 'code', code: '```' }])
  })

  it('reads a table only when the separator row follows', () => {
    expect(parse('|H|\n|:-:|\n|c|')).toEqual([
      { type: 'table', align: ['center'], head: [[text('H')]], rows: [[[text('c')]]] }
    ])
    expect(parse('|H|\n|c|')).toEqual([
      { type: 'paragraph', lines: [[text('|H|')], [text('|c|')]] }
    ])
  })

  it('carries the state of a task', () => {
    expect(parse('- [x] done')).toEqual([
      {
        type: 'list',
        isOrdered: false,
        items: [{ depth: 1, inlines: [text('done')], isTask: true, isChecked: true }]
      }
    ])
  })
})
