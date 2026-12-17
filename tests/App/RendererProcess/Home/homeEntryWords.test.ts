import { describe, expect, it } from 'vitest'
import { homeEntryWords } from '../../../../src/App/RendererProcess/Home/homeEntryWords'

describe('the words Home searches a row by', () => {
  it('are its name, its kind and format as shown, and its tags', () => {
    const words = homeEntryWords(
      {
        kind: 'received',
        id: 'd1',
        name: 'Config',
        hue: 'received',
        icon: 'braces',
        kindKey: 'homePanel.kind.received',
        formatKey: 'language.json',
        tags: ['infra', 'prod'],
        at: 0
      },
      (key) => `<${key}>`
    )
    expect(words).toEqual([
      'Config',
      '<homePanel.kind.received>',
      '<language.json>',
      'infra',
      'prod'
    ])
  })
})
