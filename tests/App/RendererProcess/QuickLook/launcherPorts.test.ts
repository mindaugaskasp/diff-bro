import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  handoffPorts,
  languageName,
  launcherPortsOf,
  launcherSources,
  offeredTool,
  rowPaintOf
} from '../../../../src/App/RendererProcess/QuickLook/launcherPorts'
import { toolHue } from '../../../../src/Modules/TextTools/renderer'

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

describe('a tool as the launcher offers it', () => {
  it('is the tool hued and grouped as the Tools panel shows it', () => {
    const offered = offeredTool('uuid')
    expect(offered?.hue).toBe(toolHue('uuid'))
    expect(offered?.groupKey).toMatch(/\S/u)
    expect(offered?.icon).toMatch(/\S/u)
  })

  it('carries the name on its tile, and the longer one a search still finds it by', () => {
    expect(offeredTool('uuid')).toMatchObject({ nameKey: 'tools.uuid.name', aliases: [] })
    expect(offeredTool('epoch')).toMatchObject({ aliases: ['Epoch / Date'] })
  })

  it('is nothing for an id no tool has', () => {
    expect(offeredTool('nope')).toBeUndefined()
  })
})

describe('whether the library can be read', () => {
  it('is readable with nothing stored, and with a library stored', () => {
    const sources = launcherSources(library)
    expect(sources.isLibraryUnreadable()).toBe(false)
    localStorage.setItem('diffbro.snippets', JSON.stringify({ entries: [] }))
    expect(sources.isLibraryUnreadable()).toBe(false)
  })

  it('is unreadable when what is stored does not parse, which leaves the window none', () => {
    localStorage.setItem('diffbro.snippets', '{not json')
    expect(launcherSources({ ...library, entries: [] }).isLibraryUnreadable()).toBe(true)
  })

  it('is not read again while the window holds snippets, for those were read', () => {
    localStorage.setItem('diffbro.snippets', '{not json')
    expect(launcherSources(library).isLibraryUnreadable()).toBe(false)
  })
})

describe('the library the launcher writes to', () => {
  it('is the window’s own, written to only while the stored library reads', () => {
    const reload = vi.fn()
    const { library: writing } = launcherPortsOf({ ...library, reload })
    expect([writing.create, writing.update, writing.load, writing.reload]).toEqual([
      library.create,
      library.update,
      library.load,
      reload
    ])
    expect(writing.isWritable?.()).toBe(true)
    localStorage.setItem('diffbro.snippets', '{ not json')
    expect(writing.isWritable?.()).toBe(false)
  })
})

describe('the name of a language', () => {
  it('is its name in the catalogue, and plain text for one it does not know', () => {
    expect(languageName('json')).toBe('JSON')
    expect(languageName('')).toBe(languageName('plaintext'))
    expect(languageName('klingon')).toBe(languageName('plaintext'))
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

describe('how a row of the launcher is painted', () => {
  it('is the icon of its kind, the colour picked for it, and the tags of the library', () => {
    const paint = rowPaintOf((tag) => (tag === 'work' ? '#123456' : null))
    expect([
      paint.iconOf('sql'),
      paint.iconOf(''),
      paint.tagColor('work'),
      paint.tagColor('x')
    ]).toEqual(['database', 'file-text', '#123456', null])
    expect([paint.rowColorHex('nope'), paint.rowColorId('nope')]).toEqual([null, null])
  })
})

describe('the launcher, wired to this window', () => {
  it('reads the library again on a summons, and sends a row to main by its kind and id', () => {
    const main = { quickLookOpen: vi.fn(async () => Promise.resolve(true)) }
    Reflect.set(window, 'api', main)
    const reload = vi.fn()
    const ports = launcherPortsOf({ ...library, reload })
    ports.library.reload()
    ports.openInMain({ kind: 'snippet', id: 's1' })
    expect([reload.mock.calls.length, main.quickLookOpen.mock.calls]).toEqual([
      1,
      [[{ kind: 'snippet', id: 's1' }]]
    ])
    expect(ports.languages.detect('SELECT 1;')).toBe('sql')
  })
})
