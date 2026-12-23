import { describe, expect, it } from 'vitest'
import type { Block } from '../../../../../src/Modules/TextTools/Domain/Markup/Block'
import JiraRendered from '../../../../../src/Modules/TextTools/Renderer/Markup/JiraRendered.vue'
import MarkdownRendered from '../../../../../src/Modules/TextTools/Renderer/Markup/MarkdownRendered.vue'
import { type Panel, mountPart, textOf } from '../ToolPanel/toolPanel'

const jira = (content: string): Panel => mountPart(JiraRendered, { content })

const tagsOf = (rendered: Panel, selector: string): string[] =>
  rendered.findAll(selector).map((element) => element.tagName.toLowerCase())

describe('JiraRendered', () => {
  it('says there is nothing to preview for empty markup', () => {
    expect(textOf(jira('').find('.ji-empty'))).toBe(
      'Nothing to preview yet — switch to Plain to write.'
    )
  })

  it('draws a heading at its level and a paragraph line by line', () => {
    const rendered = jira('h2. Title\nfirst line\nsecond line')
    expect(textOf(rendered.find('h2.ji-h'))).toBe('Title')
    expect(rendered.findAll('p.ji-p br')).toHaveLength(1)
    expect(rendered.root.querySelector('.ji-empty')).toBeNull()
  })

  it('draws every kind of inline run as its own element', () => {
    const rendered = jira('*bold* _it_ +ins+ -del- {{mono}} [Docs|https://x.io]')
    expect(tagsOf(rendered, '.ji-p > *')).toEqual(['strong', 'em', 'u', 's', 'code', 'span'])
    expect(rendered.find('.ji-link').title).toBe('https://x.io')
    expect(textOf(rendered.find('.ji-link'))).toBe('Docs')
    expect(textOf(rendered.find('code.ji-mono'))).toBe('mono')
  })

  it('draws numbered and bulleted lists, indenting the deeper items', () => {
    const rendered = jira('# one\n## two\n\n* dot')
    const numbered = rendered.findAll('ol.ji-list li')
    expect(numbered.map((entry) => entry.dataset['depth'])).toEqual(['1', '2'])
    expect(numbered.map((entry) => entry.style.marginInlineStart)).toEqual(['', '16px'])
    expect(textOf(rendered.find('ul.ji-list li'))).toBe('dot')
    expect(rendered.find('ul.ji-list').classList.contains('ji-tasks')).toBe(false)
  })

  it('numbers on past a bullet nested under the last item', () => {
    const rendered = jira('# one\n# two\n** under two\n# three')
    expect(
      rendered.findAll('ol.ji-list').map((numbered) => numbered.getAttribute('start'))
    ).toEqual(['1', '3'])
  })

  it('draws a quote, a code block and a table', () => {
    const rendered = jira('bq. quoted\n\n{code}x = 1{code}\n\n||a||b||\n|1|2|')
    expect(textOf(rendered.find('blockquote.ji-quote .ji-p'))).toBe('quoted')
    expect(rendered.find('pre.ji-code').textContent).toBe('x = 1')
    expect(rendered.findAll('.ji-table th').map((cell) => textOf(cell))).toEqual(['a', 'b'])
    expect(rendered.findAll('.ji-table td').map((cell) => textOf(cell))).toEqual(['1', '2'])
  })

  it('draws nothing, and says nothing, when given no markup at all', () => {
    const rendered = mountPart(JiraRendered, {})
    expect(rendered.find('.jira-rendered').children).toHaveLength(0)
  })

  it('draws an empty list, and the parsed blocks it is given', () => {
    const blocks: Block[] = [{ type: 'list', isOrdered: false, items: [] }]
    const rendered = mountPart(JiraRendered, { blocks })
    expect(rendered.find('ul.ji-list').children).toHaveLength(0)
    expect(rendered.root.querySelector('.ji-empty')).toBeNull()
  })
})

describe('MarkdownRendered', () => {
  it('draws Markdown through the same tree, with aligned table columns', () => {
    const rendered = mountPart(MarkdownRendered, {
      content: '# Head\n\n| a | b |\n|:-:|---|\n| 1 | 2 |'
    })
    expect(textOf(rendered.find('h1.ji-h'))).toBe('Head')
    const heads = rendered.findAll('.ji-table th')
    expect(heads.map((cell) => cell.style.textAlign)).toEqual(['center', ''])
  })

  it('draws task boxes inert in a preview and tickable when asked', () => {
    const preview = mountPart(MarkdownRendered, { content: '- [x] done\n- [ ] todo' })
    const boxes = preview.findAll('ul.ji-tasks input')
    expect(boxes.map((box) => box instanceof HTMLInputElement && box.checked)).toEqual([
      true,
      false
    ])
    expect(boxes.map((box) => box.getAttribute('tabindex'))).toEqual(['-1', '-1'])
    preview.unmount()
    const tickable = mountPart(MarkdownRendered, { content: '- [ ] todo', isTickable: true })
    const box = tickable.find('ul.ji-tasks li.ji-task input', HTMLInputElement)
    expect([box.disabled, box.getAttribute('tabindex')]).toEqual([false, '0'])
  })

  it('draws nothing for no Markdown', () => {
    const rendered = mountPart(MarkdownRendered, {})
    expect(rendered.find('.jira-rendered').children).toHaveLength(0)
  })
})
