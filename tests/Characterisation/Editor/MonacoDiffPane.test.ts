import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { type Ref, nextTick, ref } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { type LineStats, useMonacoDiffPane } from './subject'
import { type FakeDiffEditor, monaco, resetMonaco } from './fakeMonaco'
import { mountFor } from '../SharedUi/harness'

interface PaneCase {
  stats: Ref<LineStats>
  original: Ref<string>
  modified: Ref<string>
  container: Ref<HTMLElement | null>
  unmount: () => void
}

interface PaneOpening {
  language?: Ref<string>
  isHidden?: boolean
}

const unmounts: (() => void)[] = []

function containerOf(isHidden: boolean): HTMLElement | null {
  if (isHidden) return null
  const element = document.createElement('div')
  document.body.append(element)
  return element
}

function mountPane(opening: PaneOpening = {}): PaneCase {
  const refs = {
    original: ref('one\ntwo'),
    modified: ref('one\nthree'),
    container: ref(containerOf(opening.isHidden === true))
  }
  const { answer, unmount } = mountFor(() =>
    useMonacoDiffPane({ ...refs, ...(opening.language ? { language: opening.language } : {}) })
  )
  unmounts.push(unmount)
  return { stats: answer.stats, ...refs, unmount }
}

function lastDiff(): FakeDiffEditor {
  const diff = monaco.diffEditors.at(-1)
  if (!diff) throw new Error('no diff editor was created')
  return diff
}

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
  resetMonaco()
})

afterEach(() => {
  for (const unmount of unmounts.splice(0)) unmount()
  document.body.replaceChildren()
})

describe('useMonacoDiffPane: the pane it opens', () => {
  it('opens a read-only diff, wrapped, side by side down to 640px, under the app’s theme', () => {
    mountPane()
    expect(lastDiff().options).toMatchObject({
      theme: 'diffbro',
      readOnly: true,
      originalEditable: false,
      renderSideBySide: true,
      useInlineViewWhenSpaceIsLimited: true,
      renderSideBySideInlineBreakpoint: 640,
      wordWrap: 'on',
      diffWordWrap: 'on',
      ignoreTrimWhitespace: false
    })
    expect(monaco.definedThemes.map((defined) => defined.name)).toEqual(['diffbro'])
  })

  it('shows the two texts as plain text when no language is given', () => {
    mountPane()
    const shown = lastDiff().shown
    expect(shown?.original).toMatchObject({ text: 'one\ntwo', language: 'plaintext' })
    expect(shown?.modified).toMatchObject({ text: 'one\nthree', language: 'plaintext' })
  })

  it('shows them in the language given, and as plain text for an empty one', () => {
    mountPane({ language: ref('yaml') })
    expect(lastDiff().shown?.original.language).toBe('yaml')
    mountPane({ language: ref('') })
    expect(lastDiff().shown?.modified.language).toBe('plaintext')
  })

  it('sets the text at the size the modified side shows it', () => {
    mountPane()
    expect(lastDiff().updates[0]).toEqual({ fontSize: 14 })
  })
})

describe('useMonacoDiffPane: the counts', () => {
  it('has no counts until the editor has compared', () => {
    const { stats } = mountPane()
    expect(stats.value).toBeNull()
  })

  it('counts the lines added and removed once it has', () => {
    const { stats } = mountPane()
    lastDiff().finishDiff([
      {
        originalStartLineNumber: 1,
        originalEndLineNumber: 2,
        modifiedStartLineNumber: 1,
        modifiedEndLineNumber: 3
      },
      {
        originalStartLineNumber: 5,
        originalEndLineNumber: 5,
        modifiedStartLineNumber: 4,
        modifiedEndLineNumber: 0
      }
    ])
    expect(stats.value).toEqual({ additions: 3, deletions: 3 })
  })

  it('counts no change as zero, not as none', () => {
    const { stats } = mountPane()
    lastDiff().finishDiff([])
    expect(stats.value).toEqual({ additions: 0, deletions: 0 })
  })
})

describe('useMonacoDiffPane: the texts change', () => {
  it('shows new models and lets the old ones go', async () => {
    const { modified } = mountPane()
    const [oldOriginal, oldModified] = monaco.models
    modified.value = 'one\nfour'
    await nextTick()
    expect(monaco.models).toHaveLength(4)
    expect(oldOriginal?.isDisposed).toBe(true)
    expect(oldModified?.isDisposed).toBe(true)
    expect(lastDiff().shown?.modified.text).toBe('one\nfour')
  })
})

describe('useMonacoDiffPane: the language changes', () => {
  it('keeps the models in the old language until a text changes', async () => {
    const language = ref('yaml')
    const { original } = mountPane({ language })
    language.value = 'json'
    await nextTick()
    expect(monaco.models).toHaveLength(2)
    expect(lastDiff().shown?.original.language).toBe('yaml')
    original.value = 'one'
    await nextTick()
    expect(lastDiff().shown?.original.language).toBe('json')
  })
})

describe('useMonacoDiffPane: the container comes and goes', () => {
  it('opens nothing until there is a container, then opens on the texts', async () => {
    const { container, original } = mountPane({ isHidden: true })
    original.value = 'changed while hidden'
    await nextTick()
    expect(monaco.diffEditors).toHaveLength(0)
    expect(monaco.models).toHaveLength(0)
    container.value = containerOf(false)
    await nextTick()
    expect(lastDiff().shown?.original.text).toBe('changed while hidden')
  })

  it('closes the editor and its models when the container goes', async () => {
    const { container } = mountPane()
    const diff = lastDiff()
    container.value = null
    await nextTick()
    expect(diff.isDisposed).toBe(true)
    expect(monaco.models.every((model) => model.isDisposed)).toBe(true)
  })

  it('closes the editor and its models when the component goes', () => {
    const { unmount } = mountPane()
    const diff = lastDiff()
    unmount()
    unmounts.length = 0
    expect(diff.isDisposed).toBe(true)
    expect(monaco.models.every((model) => model.isDisposed)).toBe(true)
  })
})
