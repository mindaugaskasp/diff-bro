import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CodeToken } from '../../../../../src/Modules/ImageExport/Domain/spansFor'
import SnippetCode from '../../../../../src/Modules/ImageExport/Renderer/Components/SnippetCode.vue'
import type { Tokenizer } from '../../../../../src/Modules/ImageExport/Renderer/Tokenizer'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'

type Lines = readonly (readonly CodeToken[])[]

const typedTokenizer = (answers: Lines[]): Tokenizer => ({
  warm: (): void => undefined,
  tokenize: (): Lines | null => answers.shift() ?? null
})

const runsOf = (root: HTMLElement): string[][] =>
  [...root.querySelectorAll('.syn-line')].map((line) =>
    [...line.children].map((run) => `${run.className || 'plain'}:${run.textContent}`)
  )

afterEach(() => {
  vi.useRealTimers()
})

describe('SnippetCode', () => {
  it('draws plain text as plain runs, a line each, and says it is settled at once', () => {
    const code = mountComponent(SnippetCode, { code: 'one\ntwo', tokenizer: typedTokenizer([]) })
    expect(runsOf(code.root)).toEqual([['plain:one'], ['plain:two']])
    expect(code.emissions('settled')).toEqual([[]])
  })

  it('colours typed runs by their role, and leaves the rest plain', () => {
    const tokens: Lines = [
      [
        { offset: 0, type: 'keyword.sql' },
        { offset: 6, type: 'delimiter.sql' }
      ]
    ]
    const code = mountComponent(SnippetCode, {
      code: 'SELECT *',
      language: 'sql-colour',
      tokenizer: typedTokenizer([tokens])
    })
    expect(runsOf(code.root)).toEqual([['syn-keyword:SELECT', 'plain: *']])
    expect(code.emissions('settled')).toEqual([[]])
  })

  it('waits for a cold grammar before it says it is settled', async () => {
    vi.useFakeTimers()
    const cold: Lines = [[{ offset: 0, type: '' }]]
    const warm: Lines = [[{ offset: 0, type: 'number.json' }]]
    const code = mountComponent(SnippetCode, {
      code: '42',
      language: 'json-cold',
      tokenizer: typedTokenizer([cold, warm])
    })
    expect(code.emissions('settled')).toEqual([])
    await vi.advanceTimersByTimeAsync(0)
    expect(runsOf(code.root)).toEqual([['syn-number:42']])
    expect(code.emissions('settled')).toEqual([[]])
  })
})
