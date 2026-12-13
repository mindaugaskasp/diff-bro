import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { handoffPorts, launcherSources } from '../../../src/App/Renderer/launcherPorts'

const library = {
  entries: [
    {
      id: 's1',
      name: 'Deploy',
      createdAt: 1,
      language: 'sql',
      secret: false,
      tags: [],
      history: []
    }
  ],
  create: vi.fn(),
  update: vi.fn(),
  load: vi.fn(async (id: string) => Promise.resolve(`body of ${id}`))
}

beforeEach(() => {
  localStorage.clear()
})
afterEach(() => {
  Reflect.deleteProperty(window, 'api')
})

describe('what the launcher lists', () => {
  it('is the library as rows and the tools, named in the catalogue', () => {
    const sources = launcherSources(library)
    expect(sources.snippetRows().map((row) => [row.id, row.lang])).toEqual([['s1', 'sql']])
    expect(sources.toolRows().map((row) => row.id)).toContain('base64')
    expect(sources.toolRows().every((row) => typeof row.name === 'string' && row.name !== '')).toBe(
      true
    )
  })

  it('takes the tools last used from the settings the main window wrote, text only', () => {
    const sources = launcherSources(library)
    expect(sources.recentTools()).toEqual([])
    localStorage.setItem('diffbro.settings', JSON.stringify({ recentTools: ['json', 7, 'xml'] }))
    expect(sources.recentTools()).toEqual(['json', 'xml'])
    localStorage.setItem('diffbro.settings', JSON.stringify({ recentTools: 'json' }))
    expect(sources.recentTools()).toEqual([])
  })
})

describe('the hand-off of a copy', () => {
  it('loads from the library, copies and hides through main', async () => {
    const main = {
      copyText: vi.fn(async () => Promise.resolve({ ok: true })),
      quickLookHide: vi.fn()
    }
    Reflect.set(window, 'api', main)
    const ports = handoffPorts(library)
    expect(await ports.load('s1')).toBe('body of s1')
    expect(await ports.copyText('text')).toEqual({ ok: true })
    ports.hide()
    expect([main.copyText.mock.calls, main.quickLookHide.mock.calls.length]).toEqual([
      [['text']],
      1
    ])
  })
})
