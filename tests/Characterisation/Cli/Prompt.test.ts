import { describe, expect, it } from 'vitest'
import { promptSnippet, readerWith } from './ioSubject'
import { SYNTAXES } from './subject'

const ESC = String.fromCodePoint(27)

describe('the create snippet conversation, at a terminal', () => {
  it('gives up when the name or the syntax is answered with end of input', async () => {
    const atName = readerWith({ answers: [null] })
    expect(await promptSnippet({}, atName)).toBeNull()
    expect(atName.questions).toHaveLength(1)
    const atSyntax = readerWith({ answers: ['n', null] })
    expect(await promptSnippet({}, atSyntax)).toBeNull()
    expect(atSyntax.questions).toHaveLength(2)
  })

  it('discards outright on :q, and never asks again', async () => {
    const reader = readerWith({ answers: ['n', 'sql', 'typed', ':q', 'more', ':wq'] })
    expect(await promptSnippet({}, reader)).toBeNull()
    expect(reader.answers).toEqual(['more', ':wq'])
    expect(reader.shown.join('')).not.toContain('Nothing typed')
  })

  // An empty body used to exit and take the name and syntax with it.
  it('asks once more for an empty body, then gives up', async () => {
    const second = readerWith({ answers: ['n', 'sql', ':wq', 'body', ':wq'] })
    expect(await promptSnippet({}, second)).toMatchObject({ name: 'n', content: 'body' })
    expect(second.shown.filter((text) => text.includes('Nothing typed'))).toEqual([
      '  Nothing typed — try again, or :q to discard.\n'
    ])
    const never = readerWith({ answers: ['n', 'sql', ':wq', '   ', ':wq', 'late', ':wq'] })
    expect(await promptSnippet({}, never)).toBeNull()
    expect(never.answers).toEqual(['late', ':wq'])
    expect(never.shown.filter((text) => text.includes('Nothing typed'))).toHaveLength(1)
  })

  it('closes the reader however it ended', async () => {
    for (const answers of [[null], ['n', 'sql', ':q'], ['n', 'sql', 'x', ':wq']]) {
      const reader = readerWith({ answers })
      await promptSnippet({}, reader)
      expect(reader.closings).toEqual(['closed'])
    }
  })

  it('asks for a name, shows the syntax rows, asks which, then reads the body', async () => {
    const reader = readerWith({
      answers: ['Prod schema', '1', 'SELECT 1', '', '  FROM dual', ':wq']
    })
    expect(await promptSnippet({}, reader)).toEqual({
      name: 'Prod schema',
      language: SYNTAXES[0],
      content: 'SELECT 1\n\n  FROM dual',
      tags: ['cli']
    })
    expect(reader.questions.map((question) => question.text)).toEqual([
      'Name (optional) > ',
      `Syntax [1-${String(SYNTAXES.length)}, name, or enter to detect] > `,
      '',
      '',
      '',
      ''
    ])
    expect(reader.shown[0]?.split('\n').every((row) => row === '' || row.startsWith('  '))).toBe(
      true
    )
    expect(reader.shown[0]).toContain('sql')
    expect(reader.shown[1]).toBe('\nContent — :wq / :x saves · :q / :a discards · ^C cancels\n')
  })

  it('completes on the name question alone, and says so only with a library behind it', async () => {
    const reader = readerWith({ hasNames: true, answers: ['n', 'sql', 'x', ':wq'] })
    await promptSnippet({}, reader)
    expect(reader.questions.map((question) => question.isCompleting)).toEqual([
      true,
      false,
      false,
      false
    ])
    expect(reader.questions[0]?.text).toBe('Name (optional · tab completes) > ')
  })

  it('skips what a flag already answered, and reads a flag syntax by name only', async () => {
    const named = readerWith({ answers: ['sql', 'x', ':x'] })
    expect(await promptSnippet({ name: 'From flag' }, named)).toMatchObject({ name: 'From flag' })
    expect(named.questions).toHaveLength(3)
    const both = readerWith({ answers: ['x', ':wq'] })
    expect(await promptSnippet({ name: 'N', syntax: '1', tag: ['db'] }, both)).toEqual({
      name: 'N',
      language: 'auto',
      content: 'x',
      tags: ['cli', 'db']
    })
    expect(both.questions).toHaveLength(2)
    expect(both.shown).toHaveLength(1)
  })

  it('keeps every character as it was typed', async () => {
    const reader = readerWith({ answers: ['Rūta — 日本語', '', '\tέ 🙂 \u00a0', ':wq'] })
    expect(await promptSnippet({}, reader)).toMatchObject({
      name: 'Rūta — 日本語',
      language: 'auto',
      content: '\tέ 🙂 \u00a0'
    })
  })

  it('paints its questions on a colour terminal', async () => {
    const reader = readerWith({ term: { isColoured: true, width: 80 }, answers: [null] })
    await promptSnippet({}, reader)
    expect(reader.questions[0]?.text).toBe(
      `${ESC}[36mName${ESC}[0m ${ESC}[2m(optional)${ESC}[0m ${ESC}[2m>${ESC}[0m `
    )
  })
})

describe('the create snippet conversation, from a pipe', () => {
  // Piped input has seen no prompt, so reading it as answers saved the wrong thing.
  it('reads the whole of stdin as the body and asks nothing', async () => {
    const reader = readerWith({
      isTerminal: false,
      piped: 'SELECT 1\n:q\nFROM dual',
      answers: ['x']
    })
    expect(await promptSnippet({ name: 'Piped', syntax: 'sql', tag: ['db'] }, reader)).toEqual({
      name: 'Piped',
      language: 'sql',
      content: 'SELECT 1\n:q\nFROM dual',
      tags: ['cli', 'db']
    })
    expect(reader.questions).toEqual([])
    expect(reader.shown).toEqual([])
    expect(reader.closings).toEqual(['closed'])
  })

  it('saves nothing for an empty pipe', async () => {
    expect(await promptSnippet({}, readerWith({ isTerminal: false, piped: '  \n' }))).toBeNull()
  })
})
