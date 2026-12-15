import { describe, expect, it } from 'vitest'
import type { Reader } from '../../../../src/Modules/Cli/Application/Ports/Reader'
import { SnippetPromptService } from '../../../../src/Modules/Cli/Application/SnippetPromptService'

function readerWith(answers: (string | null)[], isTerminal = true): Reader & { shown: string[] } {
  const shown: string[] = []
  return {
    isTerminal,
    term: { isColoured: false, width: 40 },
    hasNames: () => false,
    ask: () => Promise.resolve(answers.shift() ?? null),
    wholeInput: () => Promise.resolve('piped'),
    show: (text): void => {
      shown.push(text)
    },
    close: (): void => undefined,
    shown
  }
}

const offer = { syntaxes: ['json', 'sql'], translate: (key: string): string => key }

describe('SnippetPromptService', () => {
  it('offers the syntaxes it was given, numbered in that order', async () => {
    const reader = readerWith(['n', '2', 'x', ':wq'])
    expect(await new SnippetPromptService(reader, offer).draft({})).toMatchObject({
      language: 'sql'
    })
    expect(reader.shown[0]).toBe('  json sql\n')
  })

  it('closes the reader when a question throws', async () => {
    const closings: string[] = []
    const reader: Reader = {
      ...readerWith([]),
      ask: () => Promise.reject(new Error('the terminal went away')),
      close: (): void => {
        closings.push('closed')
      }
    }
    await expect(new SnippetPromptService(reader, offer).draft({})).rejects.toThrow('went away')
    expect(closings).toEqual(['closed'])
  })

  it('keeps the body typed so far when the input ends mid-body', async () => {
    const reader = readerWith(['n', 'select 1', 'from t', null])
    expect(await new SnippetPromptService(reader, offer).draft({ syntax: 'sql' })).toMatchObject({
      name: 'n',
      content: 'select 1\nfrom t'
    })
  })

  it('never reads a piped syntax by number', async () => {
    const draft = await new SnippetPromptService(readerWith([], false), offer).draft({
      syntax: '1'
    })
    expect(draft).toMatchObject({ language: 'auto', content: 'piped', tags: ['cli'] })
  })
})
