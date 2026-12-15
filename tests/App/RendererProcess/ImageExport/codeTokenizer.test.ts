import { describe, expect, it, vi } from 'vitest'

const made = vi.hoisted((): { calls: (readonly unknown[])[] } => ({ calls: [] }))

vi.mock('monaco-editor', () => ({
  editor: {
    createModel: (text: string, language: string): object => {
      made.calls.push(['createModel', text, language])
      return {
        dispose: (): void => {
          made.calls.push(['dispose', language])
        }
      }
    },
    tokenize: (body: string, language: string): unknown[][] => [[{ body, language }]]
  }
}))

const { codeTokenizer } =
  await import('../../../../src/App/RendererProcess/ImageExport/codeTokenizer')

describe('codeTokenizer', () => {
  it('starts a grammar loading by making a model of its language and letting it go', () => {
    codeTokenizer.warm('json')
    expect(made.calls).toEqual([
      ['createModel', '', 'json'],
      ['dispose', 'json']
    ])
  })

  it('colours text with the editor own tokenizer', () => {
    expect(codeTokenizer.tokenize('{}', 'json')).toEqual([[{ body: '{}', language: 'json' }]])
  })
})
