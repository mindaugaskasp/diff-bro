import { describe, expect, it } from 'vitest'
import DiskChangeNotice from '../../../../../src/Modules/Comparison/Renderer/Components/DiskChangeNotice.vue'
import FormatHintBanner from '../../../../../src/Modules/Comparison/Renderer/Components/FormatHintBanner.vue'
import StartSurface from '../../../../../src/Modules/Comparison/Renderer/Components/StartSurface.vue'
import { fileAt, openComparison } from '../../../../Characterisation/Comparison/storeSubject'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'

const textOf = (element: Element): string => element.textContent.replaceAll(/\s+/g, ' ').trim()

function buttonNamed(label: string): HTMLElement {
  const found = [...document.body.querySelectorAll('button')].find(
    (button) => textOf(button) === label
  )
  if (!found) throw new Error(`no ${label} button`)
  return found
}

type Store = ReturnType<typeof openComparison>['typed']

function storeWith(left: string, right: string): Store {
  const { typed: store } = openComparison()
  store.receive('left', fileAt('a.json', left))
  store.receive('right', fileAt('b.json', right))
  return store
}

describe('DiskChangeNotice', () => {
  it('shows nothing until a file changes on disk', () => {
    const { typed: store } = openComparison()
    const notice = mountComponent(DiskChangeNotice, { store })
    expect(notice.root.querySelector('.disk-notice')).toBeNull()
  })

  it('says a file changed until it is dismissed', async () => {
    const { typed: store } = openComparison()
    store.$patch({ diskNotice: 'a.txt changed on disk' })
    const notice = mountComponent(DiskChangeNotice, { store })
    expect(textOf(notice.find('.dn-text'))).toBe('a.txt changed on disk')
    notice.find('button.dn-x').click()
    await notice.settle()
    expect(store.diskNotice).toBeNull()
  })
})

describe('FormatHintBanner', () => {
  it('shows nothing when no side can be formatted', () => {
    const banner = mountComponent(FormatHintBanner, { store: storeWith('{\n  "a": 1\n}', '1') })
    expect(banner.root.querySelector('.hint')).toBeNull()
  })

  it('formats both sides when both parse', async () => {
    const store = storeWith('{"a":1}', '[1,2]')
    const banner = mountComponent(FormatHintBanner, { store })
    expect(textOf(banner.find('.msg'))).toBe('Both sides look like JSON — pretty-print?')
    buttonNamed('Format both').click()
    await banner.settle()
    expect(store.right?.content).toBe('[\n  1,\n  2\n]')
    expect(banner.root.querySelector('.hint')).toBeNull()
  })

  it('formats the one side that can be', async () => {
    const store = storeWith('{"a":1}', '{\n  "b": 2\n}')
    const banner = mountComponent(FormatHintBanner, { store })
    buttonNamed('Format').click()
    await banner.settle()
    expect(store.left?.content).toBe('{\n  "a": 1\n}')
  })

  it('says a side does not parse, offering only to dismiss', async () => {
    const store = storeWith('{"a":}', '{"a":}')
    const banner = mountComponent(FormatHintBanner, { store })
    expect(banner.find('.hint').classList.contains('invalid')).toBe(true)
    expect(banner.root.querySelector('button.format')).toBeNull()
    buttonNamed('Dismiss').click()
    await banner.settle()
    expect(banner.root.querySelector('.hint')).toBeNull()
  })
})

describe('StartSurface', () => {
  it('starts a comparison of two files, of pasted text, or a new snippet', async () => {
    const { typed: store } = openComparison({
      disk: { '/a.txt': fileAt('a.txt'), '/b.txt': fileAt('b.txt') },
      pairPaths: ['/a.txt', '/b.txt']
    })
    const surface = mountComponent(
      StartSurface,
      { store },
      { slots: { default: (): string => 'tour' } }
    )
    expect(textOf(surface.find('h2'))).toBe('What are you comparing?')
    expect(textOf(surface.find('.start-surface'))).toContain('tour')
    buttonNamed('Two files').click()
    await surface.settle()
    expect([store.left?.name, store.right?.name]).toEqual(['a.txt', 'b.txt'])
    buttonNamed('Paste mode').click()
    expect(store.mode).toBe('paste')
    buttonNamed('New snippet').click()
    expect(surface.emissions('newSnippet')).toEqual([[]])
  })
})
