import { describe, expect, it } from 'vitest'
import { createTranslator } from '../../../src/Shared/I18n/createTranslator'
import {
  JIRA_ACTIONS,
  MARKDOWN_ACTIONS,
  type Selection,
  type ToolbarAction,
  applyJiraAction,
  applyMarkdownAction
} from './subject'

const translate = createTranslator('en')

type Apply = (id: string, selection: Selection) => Selection | null

interface Edited {
  readonly text: string
  readonly picked: string
  readonly start: number
  readonly end: number
}

// One action against a text with a selection: the new text, and what is selected in it.
function editWith(apply: Apply, id: string, selection: Selection): Edited {
  const edited = apply(id, selection)
  if (!edited) throw new Error(`no transform for ${id}`)
  return { ...edited, picked: edited.text.slice(edited.start, edited.end) }
}

const over = (text: string, start: number, end = start): Selection => ({ text, start, end })

const jira = (id: string, selection: Selection): Edited => editWith(applyJiraAction, id, selection)
const markdown = (id: string, selection: Selection): Edited =>
  editWith(applyMarkdownAction, id, selection)

const syntaxOf = (actions: readonly ToolbarAction[], id: string): string | undefined =>
  actions.find((action) => action.id === id)?.syntax

describe.each([
  ['Jira', JIRA_ACTIONS, applyJiraAction],
  ['Markdown', MARKDOWN_ACTIONS, applyMarkdownAction]
] as const)('the %s toolbar', (_name, actions, apply) => {
  it('has no transform for an unknown action', () => {
    expect(apply('nope', over('x', 0, 1))).toBeNull()
    expect(apply('', over('x', 0, 1))).toBeNull()
  })

  it('has a transform for every action it offers', () => {
    for (const action of actions)
      expect(apply(action.id, over('x', 0, 1)), action.id).not.toBeNull()
  })

  it('gives every action a catalogue label, a syntax example and a face', () => {
    for (const action of actions) {
      expect(translate(action.labelKey), action.id).not.toBe(action.labelKey)
      expect(action.syntax, action.id).not.toBe('')
      expect(Boolean(action.icon) || Boolean(action.text), action.id).toBe(true)
      expect(Boolean(action.icon) && Boolean(action.text), action.id).toBe(false)
    }
  })

  it('does not change the selection it was given', () => {
    const selection = Object.freeze(over('one two', 0, 3))
    for (const action of actions) apply(action.id, selection)
    expect(selection).toEqual({ text: 'one two', start: 0, end: 3 })
  })
})

describe('the Jira toolbar actions', () => {
  it('offers sixteen, in display order', () => {
    expect(JIRA_ACTIONS.map((action) => action.id)).toEqual([
      'bold',
      'italic',
      'underline',
      'strike',
      'code',
      'h1',
      'h2',
      'h3',
      'bullet',
      'numbered',
      'indent',
      'outdent',
      'quote',
      'table',
      'codeblock',
      'link'
    ])
  })

  it('keeps each syntax example out of the catalogue, verbatim', () => {
    expect(syntaxOf(JIRA_ACTIONS, 'link')).toBe('[text|url]')
    expect(syntaxOf(JIRA_ACTIONS, 'codeblock')).toBe('{code}')
    expect(syntaxOf(JIRA_ACTIONS, 'code')).toBe('{{text}}')
  })

  it.each([
    ['bold', '*'],
    ['italic', '_'],
    ['underline', '+'],
    ['strike', '-']
  ])('wraps a selection for %s and keeps it selected', (id, marker) => {
    expect(jira(id, over('make me bold', 8, 12))).toEqual({
      text: `make me ${marker}bold${marker}`,
      picked: 'bold',
      start: 9,
      end: 13
    })
  })

  it('uses two-character monospace markers', () => {
    expect(jira('code', over('x', 0, 1))).toEqual({ text: '{{x}}', picked: 'x', start: 2, end: 3 })
  })

  it('places the caret between the markers when nothing is selected', () => {
    expect(jira('italic', over('x', 1))).toEqual({ text: 'x__', picked: '', start: 2, end: 2 })
  })

  it('unwraps a selection that carries the markers', () => {
    expect(jira('bold', over('a *bold* b', 2, 8))).toEqual({
      text: 'a bold b',
      picked: 'bold',
      start: 2,
      end: 6
    })
    expect(jira('code', over('{{x}}', 0, 5))).toEqual({ text: 'x', picked: 'x', start: 0, end: 1 })
  })

  it('unwraps when the markers sit just outside the selection', () => {
    expect(jira('bold', over('a *bold* b', 3, 7))).toEqual({
      text: 'a bold b',
      picked: 'bold',
      start: 2,
      end: 6
    })
    expect(jira('code', over('a {{x}} b', 4, 5))).toEqual({
      text: 'a x b',
      picked: 'x',
      start: 2,
      end: 3
    })
  })

  it('wraps again when only one side carries the marker', () => {
    expect(jira('bold', over('*bold', 1, 5)).text).toBe('**bold*')
    expect(jira('bold', over('bold*', 0, 4)).text).toBe('*bold**')
    expect(jira('bold', over('*', 0, 1)).text).toBe('***')
    expect(jira('code', over('{{}', 0, 3)).text).toBe('{{{{}}}')
  })

  it('sets, replaces and removes a heading on the whole line', () => {
    expect(jira('h1', over('Title\nbody', 2))).toEqual({
      text: 'h1. Title\nbody',
      picked: 'h1. Title',
      start: 0,
      end: 9
    })
    expect(jira('h2', over('h1. Title', 5)).text).toBe('h2. Title')
    expect(jira('h3', over('h6. Title', 5)).text).toBe('h3. Title')
    expect(jira('h1', over('h1. Title', 5))).toEqual({
      text: 'Title',
      picked: 'Title',
      start: 0,
      end: 5
    })
    expect(jira('h2', over('a\nsecond\nc', 4))).toEqual({
      text: 'a\nh2. second\nc',
      picked: 'h2. second',
      start: 2,
      end: 12
    })
  })

  it('swaps a quote for a heading and back', () => {
    expect(jira('quote', over('quoted', 0)).text).toBe('bq. quoted')
    expect(jira('quote', over('h2. quoted', 0)).text).toBe('bq. quoted')
    expect(jira('h1', over('bq. quoted', 0)).text).toBe('h1. quoted')
    expect(jira('quote', over('bq. quoted', 0)).text).toBe('quoted')
  })

  it('does not take a marker with no space after it for a heading', () => {
    expect(jira('h1', over('h1.Title', 0)).text).toBe('h1. h1.Title')
  })

  it('marks every line the selection spans', () => {
    expect(jira('bullet', over('zero\none\ntwo\nthree', 6, 10))).toEqual({
      text: 'zero\n* one\n* two\nthree',
      picked: '* one\n* two',
      start: 5,
      end: 16
    })
    expect(jira('numbered', over('item', 2)).text).toBe('# item')
  })

  it('removes the markers when every line already has them', () => {
    expect(jira('bullet', over('* one\n* two', 0, 11))).toEqual({
      text: 'one\ntwo',
      picked: 'one\ntwo',
      start: 0,
      end: 7
    })
    expect(jira('bullet', over('* one\ntwo', 0, 9)).text).toBe('* * one\n* two')
  })

  it('leaves blank lines alone when marking and unmarking', () => {
    expect(jira('bullet', over('one\n\n  \ntwo', 0, 11)).text).toBe('* one\n\n  \n* two')
    expect(jira('bullet', over('* one\n\n* two', 0, 12)).text).toBe('one\n\ntwo')
    expect(jira('bullet', over('', 0)).text).toBe('')
    expect(jira('bullet', over('\n\n', 0, 2)).text).toBe('\n\n')
  })

  it('wraps a selection in a code block and selects the inside', () => {
    expect(jira('codeblock', over('a x = 1 b', 2, 7))).toEqual({
      text: 'a {code}\nx = 1\n{code} b',
      picked: 'x = 1',
      start: 9,
      end: 14
    })
  })

  it('keeps a selection as the link label, the caret in the url slot', () => {
    expect(jira('link', over('see Docs now', 4, 8))).toEqual({
      text: 'see [Docs|] now',
      picked: '',
      start: 10,
      end: 10
    })
  })

  it('inserts a placeholder link with its label selected', () => {
    expect(jira('link', over('ab', 1))).toEqual({
      text: 'a[text|url]b',
      picked: 'text',
      start: 2,
      end: 6
    })
  })

  it('repeats the marker to step in, and drops one to step out', () => {
    const stepped = jira('indent', over('* one\n* two', 0, 11))
    expect(stepped).toEqual({ text: '** one\n** two', picked: '** one\n** two', start: 0, end: 13 })
    expect(jira('outdent', stepped).text).toBe('* one\n* two')
    expect(jira('indent', over('# one', 0, 5)).text).toBe('## one')
    expect(jira('indent', over('*# one', 0, 6)).text).toBe('**# one')
    expect(jira('outdent', over('#* one', 0, 6)).text).toBe('* one')
  })

  it('leaves a line that is not a list item, and never eats the last marker', () => {
    expect(jira('indent', over('plain text\n*bold*', 0, 17)).text).toBe('plain text\n*bold*')
    expect(jira('outdent', over('* one', 0, 5)).text).toBe('* one')
    expect(jira('outdent', over('plain', 0, 5)).text).toBe('plain')
  })

  it('drops in a table with its first heading selected', () => {
    expect(jira('table', over('', 0))).toEqual({
      text: '||Column||Column||\n| | |\n',
      picked: 'Column',
      start: 2,
      end: 8
    })
  })

  it('starts the table on its own line when the caret is mid-line', () => {
    expect(jira('table', over('notes', 5))).toEqual({
      text: 'notes\n||Column||Column||\n| | |\n',
      picked: 'Column',
      start: 8,
      end: 14
    })
    expect(jira('table', over('notes\n', 6)).text).toBe('notes\n||Column||Column||\n| | |\n')
    expect(jira('table', over('ab', 1)).text).toBe('a\n||Column||Column||\n| | |\nb')
  })

  it('replaces the selection with the table', () => {
    expect(jira('table', over('gone', 0, 4)).text).toBe('||Column||Column||\n| | |\n')
  })
})

describe('the Markdown toolbar actions', () => {
  it('offers sixteen, in display order', () => {
    expect(MARKDOWN_ACTIONS.map((action) => action.id)).toEqual([
      'bold',
      'italic',
      'strike',
      'code',
      'h1',
      'h2',
      'h3',
      'bullet',
      'numbered',
      'task',
      'indent',
      'outdent',
      'quote',
      'table',
      'codeblock',
      'link'
    ])
  })

  it('keeps each syntax example out of the catalogue, verbatim', () => {
    expect(syntaxOf(MARKDOWN_ACTIONS, 'link')).toBe('[text](url)')
    expect(syntaxOf(MARKDOWN_ACTIONS, 'bold')).toBe('**text**')
    expect(syntaxOf(MARKDOWN_ACTIONS, 'codeblock')).toBe('```')
  })

  it.each([
    ['bold', '**'],
    ['italic', '*'],
    ['strike', '~~'],
    ['code', '`']
  ])('wraps a selection for %s, and unwraps it again', (id, marker) => {
    const wrapped = markdown(id, over('say hi', 4, 6))
    expect(wrapped.text).toBe(`say ${marker}hi${marker}`)
    expect(wrapped.picked).toBe('hi')
    expect(markdown(id, wrapped)).toEqual({ text: 'say hi', picked: 'hi', start: 4, end: 6 })
  })

  it('sets, replaces and removes a heading', () => {
    expect(markdown('h1', over('Title', 0)).text).toBe('# Title')
    expect(markdown('h2', over('# Title', 0)).text).toBe('## Title')
    expect(markdown('h3', over('###### Title', 0)).text).toBe('### Title')
    expect(markdown('h3', over('### Title', 0)).text).toBe('Title')
    expect(markdown('h1', over('####### Title', 0)).text).toBe('# ####### Title')
  })

  it('swaps a quote for a heading and back', () => {
    expect(markdown('quote', over('said', 0)).text).toBe('> said')
    expect(markdown('quote', over('## said', 0)).text).toBe('> said')
    expect(markdown('h1', over('> said', 0)).text).toBe('# said')
    expect(markdown('quote', over('> said', 0)).text).toBe('said')
  })

  it('marks each line as a bullet, a number or a task, and back', () => {
    expect(markdown('bullet', over('a\nb', 0, 3)).text).toBe('- a\n- b')
    expect(markdown('numbered', over('a\nb', 0, 3)).text).toBe('1. a\n1. b')
    const tasks = markdown('task', over('ship it\nwrite it up', 0, 19))
    expect(tasks.text).toBe('- [ ] ship it\n- [ ] write it up')
    expect(markdown('task', tasks).text).toBe('ship it\nwrite it up')
    expect(markdown('numbered', over('1. a\n1. b', 0, 9)).text).toBe('a\nb')
  })

  it('wraps a fenced code block around the selection', () => {
    expect(markdown('codeblock', over('x = 1', 0, 5))).toEqual({
      text: '```\nx = 1\n```',
      picked: 'x = 1',
      start: 4,
      end: 9
    })
  })

  it('builds a link from a selection, the caret in the url slot', () => {
    expect(markdown('link', over('see docs now', 4, 8))).toEqual({
      text: 'see [docs]() now',
      picked: '',
      start: 11,
      end: 11
    })
  })

  it('inserts a placeholder link with its label selected', () => {
    expect(markdown('link', over('ab', 1))).toEqual({
      text: 'a[text](url)b',
      picked: 'text',
      start: 2,
      end: 6
    })
  })

  it('steps a list item in and out by two spaces', () => {
    const stepped = markdown('indent', over('- one\n1. two\n3) three\n+ four\n* five', 0, 35))
    expect(stepped.text).toBe('  - one\n  1. two\n  3) three\n  + four\n  * five')
    expect(markdown('outdent', stepped).text).toBe('- one\n1. two\n3) three\n+ four\n* five')
    expect(markdown('outdent', over('    - deep', 0, 10)).text).toBe('  - deep')
  })

  it('outdents an item indented by one space or a tab to the edge', () => {
    expect(markdown('outdent', over(' - one', 0, 6)).text).toBe('- one')
    expect(markdown('outdent', over('\t- one', 0, 6)).text).toBe('- one')
    expect(markdown('outdent', over('- one', 0, 5)).text).toBe('- one')
  })

  it('leaves a line that is not a list item alone', () => {
    expect(markdown('indent', over('just a sentence\n-not a list\n1.neither', 0, 37)).text).toBe(
      'just a sentence\n-not a list\n1.neither'
    )
    expect(markdown('outdent', over('  prose', 0, 7)).text).toBe('  prose')
  })

  it('drops in a table with its first heading selected', () => {
    expect(markdown('table', over('', 0))).toEqual({
      text: '| Column | Column |\n| --- | --- |\n|  |  |\n',
      picked: 'Column',
      start: 2,
      end: 8
    })
    expect(markdown('table', over('notes', 5))).toMatchObject({
      text: 'notes\n| Column | Column |\n| --- | --- |\n|  |  |\n',
      picked: 'Column'
    })
  })
})
