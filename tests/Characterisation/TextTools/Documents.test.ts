import { describe, expect, it } from 'vitest'
import {
  type Tree,
  parseJira,
  parseJiraInline,
  parseMarkdown,
  parseMarkdownInline,
  serializeJira,
  serializeMarkdown
} from './subject'

type Node = Readonly<Record<string, unknown>>

const text = (content: string): Node => ({ type: 'text', text: content })
const code = (content: string): Node => ({ type: 'code', text: content })
const link = (label: string, href: string): Node => ({ type: 'link', label, href })
const emphasis = (type: string, ...inlines: readonly Node[]): Node => ({ type, inlines })
const heading = (level: number, ...inlines: readonly Node[]): Node => ({
  type: 'heading',
  level,
  inlines
})
const paragraph = (...lines: readonly (readonly Node[])[]): Node => ({ type: 'paragraph', lines })
const quote = (...children: readonly Node[]): Node => ({ type: 'quote', children })
const codeBlock = (body: string): Node => ({ type: 'code', code: body })
const entry = (depth: number, ...inlines: readonly Node[]): Node => ({ depth, inlines })
const bullets = (...items: readonly Node[]): Node => ({ type: 'list', isOrdered: false, items })
const numbers = (...items: readonly Node[]): Node => ({ type: 'list', isOrdered: true, items })
const cell = (content: string): readonly Node[] => [text(content)]

describe('Jira inline markup', () => {
  it('leaves plain text as one run', () => {
    expect(parseJiraInline('just words')).toEqual([text('just words')])
    expect(parseJiraInline('')).toEqual([])
  })

  it('keeps a marker glued to a word as text', () => {
    expect(parseJiraInline('well-formed name')).toEqual([text('well-formed name')])
    expect(parseJiraInline('2*3*4')).toEqual([text('2*3*4')])
    expect(parseJiraInline('snake_case_name')).toEqual([text('snake_case_name')])
    expect(parseJiraInline('a *b*c')).toEqual([text('a *b*c')])
  })

  it('keeps a marker that wraps nothing, or space-edged text, as text', () => {
    expect(parseJiraInline('**')).toEqual([text('**')])
    expect(parseJiraInline('* a*')).toEqual([text('* a*')])
    expect(parseJiraInline('*a *')).toEqual([text('*a *')])
    expect(parseJiraInline('*open')).toEqual([text('*open')])
    expect(parseJiraInline('{{}} []')).toEqual([text('{{}} []')])
    expect(parseJiraInline('{{open')).toEqual([text('{{open')])
  })

  it('reads the four emphasis markers', () => {
    expect(parseJiraInline('a *b* _c_ +d+ -e- end')).toEqual([
      text('a '),
      emphasis('strong', text('b')),
      text(' '),
      emphasis('em', text('c')),
      text(' '),
      emphasis('ins', text('d')),
      text(' '),
      emphasis('del', text('e')),
      text(' end')
    ])
  })

  it('closes emphasis at the first marker a word does not follow', () => {
    expect(parseJiraInline('*a*b c*')).toEqual([emphasis('strong', text('a*b c'))])
    expect(parseJiraInline('*a* *b*')).toEqual([
      emphasis('strong', text('a')),
      text(' '),
      emphasis('strong', text('b'))
    ])
    expect(parseJiraInline('(*a*)')).toEqual([text('('), emphasis('strong', text('a')), text(')')])
  })

  it('nests emphasis', () => {
    expect(parseJiraInline('*_both_*')).toEqual([emphasis('strong', emphasis('em', text('both')))])
  })

  it('reads monospace verbatim, and both link forms', () => {
    expect(parseJiraInline('{{a *b* c}}')).toEqual([code('a *b* c')])
    expect(parseJiraInline('{{a}} {{b}}')).toEqual([code('a'), text(' '), code('b')])
    expect(parseJiraInline('[Docs|http://x] and [http://y]')).toEqual([
      link('Docs', 'http://x'),
      text(' and '),
      link('http://y', 'http://y')
    ])
    expect(parseJiraInline('[a|b|c]')).toEqual([link('a', 'b|c')])
    expect(parseJiraInline('[|x]')).toEqual([link('', 'x')])
  })
})

describe('Jira blocks', () => {
  it('finds no blocks in nothing', () => {
    expect(parseJira('')).toEqual([])
    expect(parseJira('   \n  ')).toEqual([])
    expect(parseJira(null)).toEqual([])
    expect(parseJira(undefined)).toEqual([])
  })

  it('reads a heading with inline markup, at levels one to six', () => {
    expect(parseJira('h2. A *bold* title')).toEqual([
      heading(2, text('A '), emphasis('strong', text('bold')), text(' title'))
    ])
    expect(parseJira('h6. deep')).toEqual([heading(6, text('deep'))])
    expect(parseJira('h7. not one')).toEqual([paragraph([text('h7. not one')])])
    expect(parseJira('h1.glued')).toEqual([paragraph([text('h1.glued')])])
    expect(parseJira(' h1. indented')).toEqual([paragraph([text(' h1. indented')])])
  })

  it('groups a list and reads depth off the marker', () => {
    expect(parseJira('* one\n* two\n** nested\n*# mixed')).toEqual([
      bullets(entry(1, text('one')), entry(1, text('two')), entry(2, text('nested'))),
      numbers(entry(2, text('mixed')))
    ])
  })

  it('splits a numbered list from a bullet list beside it', () => {
    expect(parseJira('# first\n* second\n#* third')).toEqual([
      numbers(entry(1, text('first'))),
      bullets(entry(1, text('second')), entry(2, text('third')))
    ])
  })

  it('does not take a hyphen for a bullet', () => {
    expect(parseJira('- not a list')).toEqual([paragraph([text('- not a list')])])
    expect(parseJira('*not a list')).toEqual([paragraph([text('*not a list')])])
  })

  it('reads a code block verbatim', () => {
    expect(parseJira('{code}\nlet x = *not bold*\n\n  h1. no\n{code}')).toEqual([
      codeBlock('let x = *not bold*\n\n  h1. no')
    ])
    expect(parseJira('{code:bash}\nline one\nline two\n{code}\nafter')).toEqual([
      codeBlock('line one\nline two'),
      paragraph([text('after')])
    ])
  })

  it('reads a code block that opens and closes on one line', () => {
    expect(parseJira('{code:bash}brew upgrade --cask diff-bro{code}')).toEqual([
      codeBlock('brew upgrade --cask diff-bro')
    ])
    expect(parseJira('  {code}npm run check{code}  ')).toEqual([codeBlock('npm run check')])
    expect(parseJira('{code:js}const a = { b: 1 }{code}')).toEqual([
      codeBlock('const a = { b: 1 }')
    ])
    expect(parseJira('{code}{code}')).toEqual([codeBlock('')])
  })

  it('ends a code block wherever its closer appears', () => {
    expect(parseJira('{code:bash}\nonly{code}')).toEqual([codeBlock('only')])
    expect(parseJira('{code}\none\ntwo{code}\nafter')).toEqual([
      codeBlock('one\ntwo'),
      paragraph([text('after')])
    ])
    expect(parseJira('{code}\n{code}trailing\nafter')).toEqual([
      codeBlock(''),
      paragraph([text('after')])
    ])
  })

  it('takes an unclosed code block to the end', () => {
    expect(parseJira('{code}\none\ntwo')).toEqual([codeBlock('one\ntwo')])
    expect(parseJira('{code}')).toEqual([codeBlock('')])
  })

  it('reads a one-line quote into child blocks, joining consecutive ones', () => {
    expect(parseJira('bq. quoted *text*\nbq. more\nafter')).toEqual([
      quote(paragraph([text('quoted '), emphasis('strong', text('text'))], [text('more')])),
      paragraph([text('after')])
    ])
  })

  it('reads a fenced quote with blocks inside', () => {
    expect(parseJira('{quote}\nh3. Inside\n* one\n{quote}\nafter')).toEqual([
      quote(heading(3, text('Inside')), bullets(entry(1, text('one')))),
      paragraph([text('after')])
    ])
    expect(parseJira('{quote}\nunclosed{quote}')).toEqual([
      quote(paragraph([text('unclosed{quote}')]))
    ])
  })

  it('collects plain lines into a paragraph and splits on a blank line', () => {
    expect(parseJira('line one\r\nline two\r\rsecond para')).toEqual([
      paragraph([text('line one')], [text('line two')]),
      paragraph([text('second para')])
    ])
  })

  it('ends a paragraph at the next special line', () => {
    expect(parseJira('para\nh1. Head\npara\n* one\npara\n|a|\npara\n{code}\nx\n{code}')).toEqual([
      paragraph([text('para')]),
      heading(1, text('Head')),
      paragraph([text('para')]),
      bullets(entry(1, text('one'))),
      paragraph([text('para')]),
      { type: 'table', align: [], head: [], rows: [[cell('a')]] },
      paragraph([text('para')]),
      codeBlock('x')
    ])
    expect(parseJira('para\nbq. said\npara\n{quote}\nx\n{quote}')).toEqual([
      paragraph([text('para')]),
      quote(paragraph([text('said')])),
      paragraph([text('para')]),
      quote(paragraph([text('x')]))
    ])
  })

  it('reads a table with a header row and body rows', () => {
    expect(parseJira('||A||B||\n|1|2|\n| 3 | *4* |\nafter')).toEqual([
      {
        type: 'table',
        align: [],
        head: [cell('A'), cell('B')],
        rows: [
          [cell('1'), cell('2')],
          [cell('3'), [emphasis('strong', text('4'))]]
        ]
      },
      paragraph([text('after')])
    ])
  })

  it('takes a table with no header, and starts a new one at a second header', () => {
    expect(parseJira('  |1|2|  ')).toEqual([
      { type: 'table', align: [], head: [], rows: [[cell('1'), cell('2')]] }
    ])
    expect(parseJira('||A||\n|1|\n||B||')).toEqual([
      { type: 'table', align: [], head: [cell('A')], rows: [[cell('1')]] },
      { type: 'table', align: [], head: [cell('B')], rows: [] }
    ])
  })

  it('keeps an empty cell', () => {
    expect(parseJira('|a||b|')).toEqual([
      { type: 'table', align: [], head: [], rows: [[cell('a'), [], cell('b')]] }
    ])
  })
})

describe('Markdown inline markup', () => {
  it('leaves plain text and unclosed markers as one run', () => {
    expect(parseMarkdownInline('just words')).toEqual([text('just words')])
    expect(parseMarkdownInline('')).toEqual([])
    expect(parseMarkdownInline('a * b ` c ~~ d [e](')).toEqual([text('a * b ` c ~~ d [e](')])
    expect(parseMarkdownInline('** __ `` ~~~~')).toEqual([text('** __ `` ~~~~')])
  })

  it('reads strong, emphasis, strikethrough, code and links', () => {
    expect(parseMarkdownInline('a **b** _c_ `d` [e](http://x) ~~f~~')).toEqual([
      text('a '),
      emphasis('strong', text('b')),
      text(' '),
      emphasis('em', text('c')),
      text(' '),
      code('d'),
      text(' '),
      link('e', 'http://x'),
      text(' '),
      emphasis('del', text('f'))
    ])
  })

  it('prefers two markers over one', () => {
    expect(parseMarkdownInline('**x** *y* __z__ _w_')).toEqual([
      emphasis('strong', text('x')),
      text(' '),
      emphasis('em', text('y')),
      text(' '),
      emphasis('strong', text('z')),
      text(' '),
      emphasis('em', text('w'))
    ])
  })

  it('nests markup inside emphasis, and not inside code', () => {
    expect(parseMarkdownInline('**a _b_ `c`**')).toEqual([
      emphasis('strong', text('a '), emphasis('em', text('b')), text(' '), code('c'))
    ])
    expect(parseMarkdownInline('~~*a*~~')).toEqual([emphasis('del', emphasis('em', text('a')))])
    expect(parseMarkdownInline('`**not bold**`')).toEqual([code('**not bold**')])
  })

  it('reads a link with an empty label or target, and stops a target at a space', () => {
    expect(parseMarkdownInline('[]()')).toEqual([link('', '')])
    expect(parseMarkdownInline('[a](b c)')).toEqual([text('[a](b c)')])
    expect(parseMarkdownInline('[a]](b)')).toEqual([text('[a]](b)')])
  })
})

describe('Markdown blocks', () => {
  it('finds no blocks in nothing', () => {
    expect(parseMarkdown('')).toEqual([])
    expect(parseMarkdown(' \n\t\n')).toEqual([])
    expect(parseMarkdown(null)).toEqual([])
    expect(parseMarkdown(undefined)).toEqual([])
  })

  it('reads a heading by its hash count', () => {
    expect(parseMarkdown('### Hi *there*')).toEqual([
      heading(3, text('Hi '), emphasis('em', text('there')))
    ])
    expect(parseMarkdown('###### six')).toEqual([heading(6, text('six'))])
    expect(parseMarkdown('####### seven')).toEqual([paragraph([text('####### seven')])])
    expect(parseMarkdown('#glued')).toEqual([paragraph([text('#glued')])])
  })

  it('reads bullets with any marker and depth from the indent', () => {
    expect(parseMarkdown('- a\n  * b\n    + c\n   - d')).toEqual([
      bullets(entry(1, text('a')), entry(2, text('b')), entry(3, text('c')), entry(2, text('d')))
    ])
  })

  it('reads a numbered list, with a dot or a bracket', () => {
    expect(parseMarkdown('1. one\n2) two\n  10. deep')).toEqual([
      numbers(entry(1, text('one')), entry(1, text('two')), entry(2, text('deep')))
    ])
    expect(parseMarkdown('1. one\n- two')).toEqual([
      numbers(entry(1, text('one'))),
      bullets(entry(1, text('two')))
    ])
  })

  it('carries a task and its state', () => {
    expect(parseMarkdown('- [x] done\n- [X] also\n- [ ] todo\n- plain\n- [y] not one')).toEqual([
      bullets(
        { ...entry(1, text('done')), isTask: true, isChecked: true },
        { ...entry(1, text('also')), isTask: true, isChecked: true },
        { ...entry(1, text('todo')), isTask: true, isChecked: false },
        entry(1, text('plain')),
        entry(1, text('[y] not one'))
      )
    ])
    expect(parseMarkdown('1. [x] numbered task')).toEqual([
      numbers({ ...entry(1, text('numbered task')), isTask: true, isChecked: true })
    ])
  })

  it('reads a quote into child blocks', () => {
    expect(parseMarkdown('> quoted line\n>second\n> # head\nafter')).toEqual([
      quote(paragraph([text('quoted line')], [text('second')]), heading(1, text('head'))),
      paragraph([text('after')])
    ])
    expect(parseMarkdown('>')).toEqual([quote()])
  })

  it('reads fenced code verbatim, with either fence', () => {
    expect(parseMarkdown('```js\nconst x = **1**\n\n# no\n```\nafter')).toEqual([
      codeBlock('const x = **1**\n\n# no'),
      paragraph([text('after')])
    ])
    expect(parseMarkdown('~~~\ncode\n```\nstill\n~~~')).toEqual([codeBlock('code\n```\nstill')])
    expect(parseMarkdown('  ```\n  code\n  ```')).toEqual([codeBlock('  code')])
  })

  it('takes an unclosed fence to the end', () => {
    expect(parseMarkdown('```\none\ntwo')).toEqual([codeBlock('one\ntwo')])
    expect(parseMarkdown('```')).toEqual([codeBlock('')])
  })

  it('groups plain lines into a paragraph, ended by a blank or special line', () => {
    expect(
      parseMarkdown('line one\r\nline two\r\rnext\n# heading\npara\n- a\npara\n```\nx')
    ).toEqual([
      paragraph([text('line one')], [text('line two')]),
      paragraph([text('next')]),
      heading(1, text('heading')),
      paragraph([text('para')]),
      bullets(entry(1, text('a'))),
      paragraph([text('para')]),
      codeBlock('x')
    ])
    expect(parseMarkdown('para\n> said\npara\n1. one')).toEqual([
      paragraph([text('para')]),
      quote(paragraph([text('said')])),
      paragraph([text('para')]),
      numbers(entry(1, text('one')))
    ])
  })

  it('reads a table with its header, rows and alignment', () => {
    expect(
      parseMarkdown(
        '| A | B | C | D |\n| :-- | :-: | --: | - |\n| 1 | 2 | 3 | 4 |\n| **5** |\nafter'
      )
    ).toEqual([
      {
        type: 'table',
        align: ['left', 'center', 'right', null],
        head: [cell('A'), cell('B'), cell('C'), cell('D')],
        rows: [[cell('1'), cell('2'), cell('3'), cell('4')], [[emphasis('strong', text('5'))]]]
      },
      paragraph([text('after')])
    ])
  })

  it('needs the separator row to call it a table', () => {
    expect(parseMarkdown('use | to pipe')).toEqual([paragraph([text('use | to pipe')])])
    expect(parseMarkdown('| a | b |\nno separator')).toEqual([
      paragraph([text('| a | b |')], [text('no separator')])
    ])
    expect(parseMarkdown('| a |\n| -x- |')).toEqual([paragraph([text('| a |')], [text('| -x- |')])])
    expect(parseMarkdown('| a |')).toEqual([paragraph([text('| a |')])])
  })

  it('ends a table at a second separator row', () => {
    expect(parseMarkdown('| A |\n|---|\n| 1 |\n| --- |')).toEqual([
      { type: 'table', align: [null], head: [cell('A')], rows: [[cell('1')]] },
      paragraph([text('| --- |')])
    ])
  })
})

describe('writing Jira markup', () => {
  it('writes nothing for an empty tree', () => {
    expect(serializeJira([])).toBe('')
    expect(serializeJira(null)).toBe('')
    expect(serializeJira(undefined)).toBe('')
  })

  it('survives blocks that are missing their fields', () => {
    expect(
      serializeJira([
        { type: 'heading' },
        { type: 'paragraph' },
        { type: 'list' },
        { type: 'table' },
        { type: 'code' },
        { type: 'quote' }
      ])
    ).toBe('h1. \n\n\n\n\n\n\n\n{code}\n\n{code}\n\n{quote}\n\n{quote}')
    expect(serializeJira([{ type: 'mystery' }, null, {}])).toBe('\n\n\n\n')
  })

  it('survives inline runs that are missing their fields', () => {
    expect(
      serializeJira([
        paragraph([{ type: 'code' }, { type: 'link' }, { type: 'text' }, { type: 'mystery' }]),
        paragraph([
          { type: 'strong' },
          { type: 'link', label: 'only' },
          { type: 'link', href: 'u' }
        ])
      ])
    ).toBe('{{}}[]\n\n**[only|][|u]')
  })

  it('clamps a heading level and a list depth into range', () => {
    expect(serializeJira([heading(99), heading(0), heading(-3)])).toBe('h6. \n\nh1. \n\nh1. ')
    expect(serializeJira([bullets({ inlines: [text('x')] }, entry(0, text('y')))])).toBe('* x\n* y')
    expect(serializeJira([{ type: 'list', items: [entry(2, text('x'))] }])).toBe('** x')
  })

  it('writes headings, paragraphs and every inline marker', () => {
    expect(
      serializeJira([
        heading(1, text('One')),
        heading(3, text('Three')),
        paragraph(
          [
            emphasis('strong', text('b')),
            text(' '),
            emphasis('em', text('i')),
            text(' '),
            emphasis('ins', text('u')),
            text(' '),
            emphasis('del', text('s')),
            text(' '),
            code('c')
          ],
          [emphasis('strong', emphasis('em', text('both')))]
        )
      ])
    ).toBe('h1. One\n\nh3. Three\n\n*b* _i_ +u+ -s- {{c}}\n*_both_*')
  })

  it('collapses a link whose label is its target', () => {
    expect(
      serializeJira([
        paragraph([link('Docs', 'https://x.test')], [link('https://x.test', 'https://x.test')])
      ])
    ).toBe('[Docs|https://x.test]\n[https://x.test]')
  })

  it('repeats the list marker for depth, and drops a task box', () => {
    expect(
      serializeJira([
        bullets(entry(1, text('top')), entry(2, text('nested')), entry(3, text('deeper'))),
        numbers(entry(1, text('a')), entry(2, text('b'))),
        bullets({ ...entry(1, text('done')), isTask: true, isChecked: true })
      ])
    ).toBe('* top\n** nested\n*** deeper\n\n# a\n## b\n\n* done')
  })

  it('fences a quote and a code block', () => {
    expect(
      serializeJira([
        quote(heading(2, text('Title')), paragraph([text('body')])),
        codeBlock('const a = 1\nconst b = 2')
      ])
    ).toBe('{quote}\nh2. Title\n\nbody\n{quote}\n\n{code}\nconst a = 1\nconst b = 2\n{code}')
  })

  it('writes a table, with or without a header, and no alignment row', () => {
    expect(
      serializeJira([
        {
          type: 'table',
          align: ['left'],
          head: [cell('a'), cell('b')],
          rows: [[cell('1'), cell('2')]]
        },
        { type: 'table', align: [], head: [], rows: [[cell('1'), cell('2')], [cell('3')]] }
      ])
    ).toBe('|| a || b ||\n| 1 | 2 |\n\n| 1 | 2 |\n| 3 |')
  })
})

describe('writing Markdown', () => {
  it('writes nothing for an empty tree', () => {
    expect(serializeMarkdown([])).toBe('')
    expect(serializeMarkdown(null)).toBe('')
    expect(serializeMarkdown(undefined)).toBe('')
  })

  it('survives blocks that are missing their fields', () => {
    expect(
      serializeMarkdown([
        { type: 'heading' },
        { type: 'paragraph' },
        { type: 'list' },
        { type: 'code' },
        { type: 'quote' }
      ])
    ).toBe('# \n\n\n\n\n\n```\n\n```\n\n>')
    expect(serializeMarkdown([{ type: 'table' }])).toBe('|  |')
    expect(serializeMarkdown([{ type: 'mystery' }, null, {}])).toBe('\n\n\n\n')
  })

  it('survives inline runs that are missing their fields', () => {
    expect(
      serializeMarkdown([
        paragraph([{ type: 'code' }, { type: 'link' }, { type: 'text' }, { type: 'mystery' }]),
        paragraph([{ type: 'strong' }, { type: 'ins' }])
      ])
    ).toBe('``[]()\n\n****')
  })

  it('clamps a heading level and a list depth into range', () => {
    expect(serializeMarkdown([heading(99), heading(0)])).toBe('###### \n\n# ')
    expect(serializeMarkdown([bullets({ inlines: [text('x')] }, entry(0, text('y')))])).toBe(
      '- x\n- y'
    )
    expect(serializeMarkdown([{ type: 'list', items: [entry(2, text('x'))] }])).toBe('  - x')
  })

  it('writes headings, paragraphs and every inline marker', () => {
    expect(
      serializeMarkdown([
        heading(1, text('One')),
        heading(6, text('Six')),
        paragraph(
          [
            emphasis('strong', text('b')),
            text(' '),
            emphasis('em', text('i')),
            text(' '),
            emphasis('del', text('s')),
            text(' '),
            code('c'),
            text(' '),
            link('l', 'u')
          ],
          [emphasis('ins', text('under'), emphasis('em', text('lined')))]
        )
      ])
    ).toBe('# One\n\n###### Six\n\n**b** *i* ~~s~~ `c` [l](u)\nunder*lined*')
  })

  it('indents nested items two spaces a level', () => {
    expect(
      serializeMarkdown([
        bullets(entry(1, text('top')), entry(2, text('nested')), entry(3, text('deeper')))
      ])
    ).toBe('- top\n  - nested\n    - deeper')
  })

  it('numbers ordered items at each depth, restarting under a new parent', () => {
    expect(
      serializeMarkdown([
        numbers(
          entry(1, text('a')),
          entry(2, text('a1')),
          entry(2, text('a2')),
          entry(1, text('b')),
          entry(2, text('b1')),
          entry(3, text('deep')),
          entry(1, text('c'))
        )
      ])
    ).toBe('1. a\n  1. a1\n  2. a2\n2. b\n  1. b1\n    1. deep\n3. c')
  })

  it('writes task state', () => {
    expect(
      serializeMarkdown([
        bullets(
          { ...entry(1, text('todo')), isTask: true, isChecked: false },
          { ...entry(1, text('done')), isTask: true, isChecked: true },
          { ...entry(1, text('plain')), isChecked: true }
        ),
        numbers({ ...entry(1, text('step')), isTask: true })
      ])
    ).toBe('- [ ] todo\n- [x] done\n- plain\n\n1. [ ] step')
  })

  it('prefixes every line of a quote, blank ones bare', () => {
    expect(
      serializeMarkdown([
        quote(heading(2, text('Title')), paragraph([text('body')], [text('more')])),
        codeBlock('const a = 1\n\nconst b = 2')
      ])
    ).toBe('> ## Title\n>\n> body\n> more\n\n```\nconst a = 1\n\nconst b = 2\n```')
  })

  it('writes a table with its alignment row', () => {
    expect(
      serializeMarkdown([
        {
          type: 'table',
          align: ['left', 'center', 'right', null],
          head: [cell('a'), cell('b'), cell('c'), cell('d')],
          rows: [[cell('1'), cell('2'), cell('3'), cell('4')]]
        }
      ])
    ).toBe('| a | b | c | d |\n| :--- | :---: | ---: | --- |\n| 1 | 2 | 3 | 4 |')
  })

  it('sizes the separator from the head, else from the first row', () => {
    expect(
      serializeMarkdown([{ type: 'table', align: [], head: [cell('a'), cell('b')], rows: [] }])
    ).toBe('| a | b |\n| --- | --- |')
    expect(
      serializeMarkdown([{ type: 'table', rows: [[cell('1'), cell('2')], [cell('3')]] }])
    ).toBe('| --- | --- |\n| 1 | 2 |\n| 3 |')
    expect(
      serializeMarkdown([{ type: 'table', align: ['mystery'], head: [cell('a')], rows: [] }])
    ).toBe('| a |\n| --- |')
  })
})

const MARKDOWN_FIXTURES = [
  '# Heading',
  'Plain paragraph.',
  'Mixed **bold** and *em* and ~~gone~~ and `code`.',
  'A [link](https://x.test) mid-sentence.',
  '- one\n- two',
  '- top\n  - nested\n    - deeper',
  '1. first\n2. second',
  '- [ ] todo\n- [x] done',
  '> quoted line',
  '```\nfn()\n```',
  '| a | b |\n| --- | --- |\n| 1 | 2 |',
  '| a | b |\n| :--- | ---: |\n| 1 | 2 |',
  '# Title\n\nBody text.\n\n- a\n- b'
]

const JIRA_FIXTURES = [
  'h1. Heading',
  'Plain paragraph.',
  'Mixed *bold* and _em_ and +ins+ and -del- and {{code}}.',
  'A [link|https://x.test] mid-sentence.',
  '* one\n* two',
  '* top\n** nested\n*** deeper',
  '# first\n# second',
  '{quote}\nquoted line\n{quote}',
  '{code}\nfn()\n{code}',
  '|| a || b ||\n| 1 | 2 |',
  '| 1 | 2 |',
  'h1. Title\n\nBody text.\n\n* a\n* b'
]

interface Dialect {
  readonly parse: (source: string) => Tree
  readonly serialize: (blocks: unknown) => string
}

const MARKDOWN: Dialect = { parse: parseMarkdown, serialize: serializeMarkdown }
const JIRA: Dialect = { parse: parseJira, serialize: serializeJira }

describe.each([
  ['Markdown', MARKDOWN, MARKDOWN_FIXTURES],
  ['Jira', JIRA, JIRA_FIXTURES]
] as const)('a %s round trip', (_name, dialect, fixtures) => {
  it.each(fixtures)('writes %j back as it was', (source) => {
    expect(dialect.serialize(dialect.parse(source))).toBe(source)
  })

  it.each(fixtures)('keeps the tree of %j through text', (source) => {
    expect(dialect.parse(dialect.serialize(dialect.parse(source)))).toEqual(dialect.parse(source))
  })
})

describe('what a round trip normalises', () => {
  it.each([
    ['* item', '- item'],
    ['+ item', '- item'],
    ['_em_', '*em*'],
    ['__strong__', '**strong**'],
    ['1) first', '1. first'],
    ['~~~\ncode\n~~~', '```\ncode\n```'],
    ['5. five\n9. nine', '1. five\n2. nine'],
    ['```js\ncode\n```', '```\ncode\n```'],
    ['|a|b|\n|-|:-:|\n|1|2|', '| a | b |\n| --- | :---: |\n| 1 | 2 |']
  ])('Markdown %j becomes %j', (source, normalised) => {
    expect(serializeMarkdown(parseMarkdown(source))).toBe(normalised)
  })

  it.each([
    ['bq. quoted', '{quote}\nquoted\n{quote}'],
    ['{code:java}\nx\n{code}', '{code}\nx\n{code}'],
    ['[https://x.test|https://x.test]', '[https://x.test]'],
    ['||a||b||\n|1|2|', '|| a || b ||\n| 1 | 2 |']
  ])('Jira %j becomes %j', (source, normalised) => {
    expect(serializeJira(parseJira(source))).toBe(normalised)
  })

  it('carries a tree from one dialect to the other', () => {
    expect(serializeMarkdown(parseJira('+underlined+'))).toBe('underlined')
    expect(serializeJira(parseMarkdown('- [x] done'))).toBe('* done')
    expect(serializeJira(parseMarkdown('## Title\n\n1. a\n  1. b\n\n> said\n\n```\nx\n```'))).toBe(
      'h2. Title\n\n# a\n## b\n\n{quote}\nsaid\n{quote}\n\n{code}\nx\n{code}'
    )
    expect(serializeMarkdown(parseJira('h2. Title\n\n||a||\n|*b*|'))).toBe(
      '## Title\n\n| a |\n| --- |\n| **b** |'
    )
  })
})
