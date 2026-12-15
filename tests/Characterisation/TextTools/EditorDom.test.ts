import { beforeEach, describe, expect, it } from 'vitest'
import { caretRange, rootOf, selectIn, textIn } from './dom'
import { formatDom, caretOffset, domToBlocks, isInListItem, restoreCaret } from './rendererSubject'
import { serializeMarkdown } from './subject'

const text = (content: string): Record<string, string> => ({ type: 'text', text: content })
const paragraph = (...lines: readonly unknown[][]): Record<string, unknown> => ({
  type: 'paragraph',
  lines
})

const markupOf = (root: Element): string => serializeMarkdown(domToBlocks(root))

beforeEach(() => {
  document.body.replaceChildren()
  window.getSelection()?.removeAllRanges()
})

describe('the caret as a character offset', () => {
  it('is nothing with no root, no selection, or a caret elsewhere', () => {
    const root = rootOf('hello')
    expect(caretOffset(null)).toBeNull()
    expect(caretOffset(root)).toBeNull()
    const other = document.createElement('div')
    other.textContent = 'elsewhere'
    document.body.append(other)
    selectIn(other.firstChild ?? other, 3)
    expect(caretOffset(root)).toBeNull()
  })

  it('counts characters from the start of the root, across elements', () => {
    const root = rootOf('a <strong>bold</strong> b')
    selectIn(textIn(root, 'strong'), 2)
    expect(caretOffset(root)).toBe(4)
    selectIn(root.firstChild ?? root, 1)
    expect(caretOffset(root)).toBe(1)
  })

  it('goes back to the same character after the nodes were replaced', () => {
    const root = rootOf('a <strong>bold</strong> b')
    restoreCaret(root, 4)
    expect(caretRange().startContainer).toBe(textIn(root, 'strong'))
    expect(caretRange().startOffset).toBe(2)
    expect(caretRange().collapsed).toBe(true)
    restoreCaret(root, 0)
    expect(caretOffset(root)).toBe(0)
  })

  it('stops at the end for an offset past it', () => {
    const root = rootOf('short')
    restoreCaret(root, 999)
    expect(caretOffset(root)).toBe(5)
  })

  it('leaves the selection alone for no root, no offset or no text', () => {
    const root = rootOf('hello')
    selectIn(root.firstChild ?? root, 2)
    restoreCaret(root, null)
    restoreCaret(null, 4)
    expect(caretOffset(root)).toBe(2)
    expect(() => {
      restoreCaret(rootOf(''), 3)
    }).not.toThrow()
  })
})

describe('reading the rendered view back', () => {
  it('reads nothing from no root or an empty one', () => {
    expect(domToBlocks(null)).toEqual([])
    expect(domToBlocks(rootOf(''))).toEqual([])
    expect(domToBlocks(rootOf('<p class="ji-p"></p>   '))).toEqual([])
  })

  it('reads a heading at each level', () => {
    expect(domToBlocks(rootOf('<h2 class="ji-h">Title</h2><h6>deep</h6>'))).toEqual([
      { type: 'heading', level: 2, inlines: [text('Title')] },
      { type: 'heading', level: 6, inlines: [text('deep')] }
    ])
  })

  it('reads a paragraph, split at each line break', () => {
    expect(domToBlocks(rootOf('<p class="ji-p">one<br>two<br></p>'))).toEqual([
      paragraph([text('one')], [text('two')])
    ])
    expect(domToBlocks(rootOf('<p class="ji-p"><br>two</p>'))).toEqual([
      paragraph([], [text('two')])
    ])
  })

  it('reads every inline element back to its run', () => {
    const root = rootOf(
      '<p class="ji-p"><strong>b</strong><em>i</em><u>u</u><s>s</s>' +
        '<code class="ji-mono">c</code><span class="ji-link" title="https://x.test">l</span>' +
        '<span class="ji-link">bare</span></p>'
    )
    expect(domToBlocks(root)).toEqual([
      paragraph([
        { type: 'strong', inlines: [text('b')] },
        { type: 'em', inlines: [text('i')] },
        { type: 'ins', inlines: [text('u')] },
        { type: 'del', inlines: [text('s')] },
        { type: 'code', text: 'c' },
        { type: 'link', label: 'l', href: 'https://x.test' },
        { type: 'link', label: 'bare', href: '' }
      ])
    ])
  })

  it('reads nested emphasis', () => {
    expect(domToBlocks(rootOf('<p class="ji-p"><strong>a<em>b</em></strong></p>'))).toEqual([
      paragraph([{ type: 'strong', inlines: [text('a'), { type: 'em', inlines: [text('b')] }] }])
    ])
  })

  it('reads a list, its kind and each depth', () => {
    const root = rootOf(
      '<ul class="ji-list"><li data-depth="1">top</li><li data-depth="2">nested</li><li>bare</li>' +
        '<li data-depth="0">zero</li></ul><ol class="ji-list"><li data-depth="1">a</li></ol>'
    )
    expect(domToBlocks(root)).toEqual([
      {
        type: 'list',
        isOrdered: false,
        items: [
          { depth: 1, inlines: [text('top')] },
          { depth: 2, inlines: [text('nested')] },
          { depth: 1, inlines: [text('bare')] },
          { depth: 1, inlines: [text('zero')] }
        ]
      },
      { type: 'list', isOrdered: true, items: [{ depth: 1, inlines: [text('a')] }] }
    ])
  })

  it('reads a task from the live checkbox, not its attribute', () => {
    const root = rootOf(
      '<ul class="ji-list ji-tasks">' +
        '<li class="ji-task" data-depth="1"><input type="checkbox">todo</li>' +
        '<li class="ji-task" data-depth="1"><input type="checkbox" checked>done</li>' +
        '<li class="ji-task" data-depth="1"><input type="checkbox">ticked</li></ul>'
    )
    const last = root.querySelectorAll('input')[2]
    if (last) last.checked = true
    expect(domToBlocks(root)).toEqual([
      {
        type: 'list',
        isOrdered: false,
        items: [
          { depth: 1, isTask: true, isChecked: false, inlines: [text('todo')] },
          { depth: 1, isTask: true, isChecked: true, inlines: [text('done')] },
          { depth: 1, isTask: true, isChecked: true, inlines: [text('ticked')] }
        ]
      }
    ])
  })

  it('reads a code block verbatim', () => {
    expect(domToBlocks(rootOf('<pre class="ji-code">a &lt; b\nc</pre>'))).toEqual([
      { type: 'code', code: 'a < b\nc' }
    ])
  })

  it('reads a quote through its inner wrapper, or without one', () => {
    const quoted = { type: 'quote', children: [paragraph([text('in')])] }
    expect(
      domToBlocks(
        rootOf(
          '<blockquote class="ji-quote"><div class="jira-rendered"><p class="ji-p">in</p></div></blockquote>'
        )
      )
    ).toEqual([quoted])
    expect(
      domToBlocks(rootOf('<blockquote class="ji-quote"><p class="ji-p">in</p></blockquote>'))
    ).toEqual([quoted])
  })

  it('reads a table, its head and the alignment of each column', () => {
    const root = rootOf(
      '<div class="ji-table-wrap"><table class="ji-table">' +
        '<thead><tr><th style="text-align: center;">h</th><th>k</th></tr></thead>' +
        '<tbody><tr><td>c</td><td><strong>d</strong></td></tr></tbody></table></div>'
    )
    expect(domToBlocks(root)).toEqual([
      {
        type: 'table',
        align: ['center', null],
        head: [[text('h')], [text('k')]],
        rows: [[[text('c')], [{ type: 'strong', inlines: [text('d')] }]]]
      }
    ])
  })

  it('reads a table with no head, aligned by its first row or not at all', () => {
    expect(
      domToBlocks(
        rootOf(
          '<div class="ji-table-wrap"><table><tbody><tr><td style="text-align: right;">c</td></tr></tbody></table></div>'
        )
      )
    ).toEqual([{ type: 'table', align: ['right'], head: [], rows: [[[text('c')]]] }])
    expect(
      domToBlocks(rootOf('<div><table><tbody><tr><td>c</td></tr></tbody></table></div>'))
    ).toEqual([{ type: 'table', align: [], head: [], rows: [[[text('c')]]] }])
  })

  it('takes a run of loose nodes under the root as one paragraph', () => {
    const root = rootOf('hello<strong>!</strong><br>more<div>world</div>tail')
    expect(domToBlocks(root)).toEqual([
      paragraph([text('hello'), { type: 'strong', inlines: [text('!')] }], [text('more')]),
      paragraph([text('world')]),
      paragraph([text('tail')])
    ])
  })

  it('lets an element it does not know come back only as its text', () => {
    expect(domToBlocks(rootOf('<div><iframe src="evil"></iframe>hello</div>'))).toEqual([
      paragraph([text('hello')])
    ])
    expect(domToBlocks(rootOf('<p class="ji-p">a<span class="what">b</span><i></i></p>'))).toEqual([
      paragraph([text('a'), text('b')])
    ])
  })

  it('skips what a browser leaves behind', () => {
    const root = rootOf(
      '<p class="ji-p"></p><p class="ji-p">x</p><div class="ji-table-wrap"></div>'
    )
    root.querySelectorAll('p')[1]?.append(document.createTextNode(''), document.createComment('n'))
    root.append(document.createComment('between'))
    expect(domToBlocks(root)).toEqual([paragraph([text('x')])])
  })
})

describe('formatting the rendered view', () => {
  it('declines with no root, no caret in it, or an action it does not have', () => {
    expect(formatDom(null, 'bold')).toBe('declined')
    const root = rootOf('<p class="ji-p">x</p>')
    expect(formatDom(root, 'h1')).toBe('declined')
    const other = document.createElement('p')
    other.textContent = 'elsewhere'
    document.body.append(other)
    selectIn(other.firstChild ?? other, 0, 4)
    expect(formatDom(root, 'bold')).toBe('declined')
    selectIn(textIn(root, 'p'), 0, 1)
    expect(formatDom(root, 'nope')).toBe('declined')
    expect(formatDom(root, 'toString')).toBe('declined')
    expect(markupOf(root)).toBe('x')
  })

  it.each([
    ['bold', 'a **mid** b'],
    ['italic', 'a *mid* b'],
    ['strike', 'a ~~mid~~ b'],
    ['code', 'a `mid` b'],
    ['link', 'a [mid]() b']
  ])('%s wraps the selection', (id, markup) => {
    const root = rootOf('<p class="ji-p">a mid b</p>')
    selectIn(textIn(root, 'p'), 2, 5)
    expect(formatDom(root, id)).toBe('formatted')
    expect(markupOf(root)).toBe(markup)
  })

  it('marks inline code and a link with the classes the reader knows', () => {
    const root = rootOf('<p class="ji-p">a mid b</p>')
    selectIn(textIn(root, 'p'), 2, 5)
    formatDom(root, 'code')
    expect(root.querySelector('code')?.className).toBe('ji-mono')
    const linked = rootOf('<p class="ji-p">a mid b</p>')
    selectIn(textIn(linked, 'p'), 2, 5)
    formatDom(linked, 'link')
    expect(linked.querySelector('span.ji-link')?.getAttribute('title')).toBe('')
    expect(linked.querySelector('strong')).toBeNull()
  })

  it('wraps nothing when nothing is selected', () => {
    const root = rootOf('<p class="ji-p">abc</p>')
    selectIn(textIn(root, 'p'), 1)
    expect(formatDom(root, 'bold')).toBe('declined')
    expect(formatDom(root, 'link')).toBe('declined')
    expect(markupOf(root)).toBe('abc')
  })

  it.each([
    ['h1', '# text'],
    ['h2', '## text'],
    ['h3', '### text'],
    ['quote', '> text'],
    ['bullet', '- text'],
    ['numbered', '1. text'],
    ['task', '- [ ] text']
  ])('%s retags the block that holds the caret, and only that one', (id, markup) => {
    const root = rootOf('<p class="ji-p">before</p><p class="ji-p">text</p>')
    selectIn(textIn(root, 'p', 1), 1)
    expect(formatDom(root, id)).toBe('formatted')
    expect(markupOf(root)).toBe(`before\n\n${markup}`)
  })

  it('takes a heading back off when the same level is applied again', () => {
    const root = rootOf('<h2 class="ji-h">text</h2>')
    selectIn(textIn(root, 'h2'), 1)
    expect(formatDom(root, 'h2')).toBe('formatted')
    expect(markupOf(root)).toBe('text')
    expect(root.querySelector('p')?.className).toBe('ji-p')
    selectIn(textIn(root, 'p'), 1)
    formatDom(root, 'h3')
    expect(root.querySelector('h3')?.className).toBe('ji-h')
    formatDom(root, 'h1')
    expect(markupOf(root)).toBe('# text')
  })

  it('builds the task shape the renderer draws', () => {
    const root = rootOf('<p class="ji-p">item</p>')
    selectIn(textIn(root, 'p'), 1)
    formatDom(root, 'task')
    expect(root.querySelector('ul.ji-list.ji-tasks > li.ji-task[data-depth="1"]')).not.toBeNull()
    expect(root.querySelector('ul')?.className).toBe('ji-list ji-tasks')
    expect(root.querySelector('li > input[type=checkbox]')).not.toBeNull()
  })

  it('builds a plain list with no checkbox', () => {
    const root = rootOf('<p class="ji-p">item</p>')
    selectIn(textIn(root, 'p'), 1)
    formatDom(root, 'numbered')
    expect(root.querySelector('ol')?.className).toBe('ji-list')
    expect(root.querySelector('li')?.className).toBe('')
    expect(root.querySelector('input')).toBeNull()
  })

  it('wraps a quote in the two elements the renderer draws', () => {
    const root = rootOf('<p class="ji-p">said</p>')
    selectIn(textIn(root, 'p'), 1)
    formatDom(root, 'quote')
    expect(root.querySelector('blockquote.ji-quote > div.jira-rendered > p.ji-p')).not.toBeNull()
  })

  it('turns the block into a code block, never an empty one', () => {
    const root = rootOf('<p class="ji-p">x = <strong>1</strong></p>')
    selectIn(textIn(root, 'p'), 1)
    expect(formatDom(root, 'codeblock')).toBe('formatted')
    expect(markupOf(root)).toBe('```\nx = 1\n```')
    expect(root.querySelector('pre')?.className).toBe('ji-code')
    const empty = rootOf('<p class="ji-p"><br></p>')
    selectIn(empty.querySelector('p') ?? empty, 0)
    formatDom(empty, 'codeblock')
    expect(empty.querySelector('pre')?.textContent).toBe(' ')
  })

  it('replaces the block with a two-column table', () => {
    const root = rootOf('<p class="ji-p">x</p>')
    selectIn(textIn(root, 'p'), 1)
    expect(formatDom(root, 'table')).toBe('formatted')
    expect(markupOf(root)).toBe('| Column | Column |\n| --- | --- |\n|  |  |')
    expect(root.querySelector('div.ji-table-wrap > table.ji-table')).not.toBeNull()
  })

  it('steps a list item in and out, and never past the first level', () => {
    const root = rootOf(
      '<ul class="ji-list"><li data-depth="1">one</li><li data-depth="1">two</li></ul>'
    )
    selectIn(textIn(root, 'li', 1), 0)
    expect(isInListItem(root)).toBe(true)
    expect(formatDom(root, 'indent')).toBe('formatted')
    expect(formatDom(root, 'indent')).toBe('formatted')
    expect(markupOf(root)).toBe('- one\n    - two')
    expect(formatDom(root, 'outdent')).toBe('formatted')
    expect(markupOf(root)).toBe('- one\n  - two')
    selectIn(textIn(root, 'li', 0), 0)
    expect(formatDom(root, 'outdent')).toBe('declined')
    expect(markupOf(root)).toBe('- one\n  - two')
  })

  it('steps a list item whose depth was never written', () => {
    const root = rootOf('<ul class="ji-list"><li><strong>one</strong></li></ul>')
    selectIn(textIn(root, 'strong'), 0)
    expect(formatDom(root, 'indent')).toBe('formatted')
    expect(root.querySelector('li')?.getAttribute('data-depth')).toBe('2')
  })

  it('does not step what is not a list item', () => {
    const root = rootOf('<p class="ji-p">plain</p>')
    selectIn(textIn(root, 'p'), 1)
    expect(isInListItem(root)).toBe(false)
    expect(isInListItem(null)).toBe(false)
    expect(formatDom(root, 'indent')).toBe('declined')
    expect(formatDom(root, 'outdent')).toBe('declined')
  })

  it.each([
    ['h1', '# loose!\n\nnext'],
    ['quote', '> loose!\n\nnext'],
    ['bullet', '- loose!\n\nnext'],
    ['numbered', '1. loose!\n\nnext'],
    ['task', '- [ ] loose!\n\nnext']
  ])('%s takes a whole loose run under the caret as its block', (id, markup) => {
    const root = rootOf('lo<em></em>ose<span>!</span><div>next</div>')
    root.querySelector('em')?.remove()
    selectIn(root.childNodes[1] ?? root, 1)
    expect(formatDom(root, id)).toBe('formatted')
    expect(markupOf(root)).toBe(markup)
  })

  it('takes the block at a caret that sits on the root itself', () => {
    const root = rootOf('<p class="ji-p">one</p><p class="ji-p">two</p>')
    selectIn(root, 1)
    expect(formatDom(root, 'h1')).toBe('formatted')
    expect(markupOf(root)).toBe('one\n\n# two')
    selectIn(root, 2)
    expect(formatDom(root, 'h2')).toBe('formatted')
    expect(markupOf(root)).toBe('one\n\n## two')
  })

  it.each(['bullet', 'h1', 'quote', 'numbered'])(
    'keeps the caret where it was in a paragraph after %s',
    (id) => {
      const root = rootOf('<p class="ji-p">abc</p>')
      const typed = textIn(root, 'p')
      selectIn(typed, 2)
      formatDom(root, id)
      expect(caretRange().startContainer).toBe(typed)
      expect(caretRange().startOffset).toBe(2)
    }
  )

  it.each(['bullet', 'h1', 'quote', 'numbered'])(
    'keeps the caret where it was in loose text after %s',
    (id) => {
      const root = rootOf('abc')
      const typed = root.childNodes[0]
      if (!typed) throw new Error('no loose text')
      selectIn(typed, 2)
      formatDom(root, id)
      expect(caretRange().startContainer).toBe(typed)
      expect(caretRange().startOffset).toBe(2)
    }
  )
})
