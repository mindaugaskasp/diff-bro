import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import { type Ref, nextTick, ref } from 'vue'
import { createMergeStore } from '../../../../src/Modules/Merge/Renderer/createMergeStore'
import type { MergeStore } from '../../../../src/Modules/Merge/Renderer/MergeStore'
import type { Side } from '../../../../src/Modules/Merge/Renderer/Panes'
import {
  type MergePanes,
  useMergePanes
} from '../../../../src/Modules/Merge/Renderer/useMergePanes'
import type { FakeEditor } from '../../../Characterisation/Merge/fakeEditor'
import { mountComponent } from '../../../Shared/Ui/mountComponent'
import { type Bench, SHOWN, type View, clientOver, holderOf, newBench, newMain } from './mergeScene'

type Containers = Record<Side, Ref<HTMLElement | null>>

interface Scene {
  readonly panes: MergePanes
  readonly merge: MergeStore
  readonly bench: Bench
  readonly containers: Containers
  readonly mounted: View
}

function scene(placed: readonly Side[]): Scene {
  const pinia = createPinia()
  setActivePinia(pinia)
  const merge = createMergeStore({ client: clientOver(newMain()) })()
  merge.begin(SHOWN)
  const bench = newBench()
  const containers: Containers = { ours: ref(null), merged: ref(null), theirs: ref(null) }
  for (const side of placed) containers[side].value = document.createElement('div')
  const held: { panes: MergePanes[] } = { panes: [] }
  const holder = holderOf(() => {
    held.panes.push(useMergePanes(containers, merge, bench.workbench))
  })
  const { find, findAll, settle, unmount } = mountComponent(holder, {}, { pinia })
  const mounted = { find, findAll, settle, unmount }
  const [panes] = held.panes
  if (!panes) throw new Error('the panes were not made')
  return { panes, merge, bench, containers, mounted }
}

const ALL: readonly Side[] = ['ours', 'merged', 'theirs']
const classesOf = (editor: FakeEditor | undefined): unknown[] =>
  (editor?.decorations() ?? []).map(({ options }) => options['className'])

describe('useMergePanes', () => {
  it('answers nothing and lays out no take buttons before the panes exist', () => {
    const { panes, merge, bench } = scene([])
    panes.create()
    panes.take(0, 'theirs')
    panes.takeAll('ours')
    panes.reveal(0)
    expect(bench.made).toEqual([])
    expect(merge.remaining()).toBe(2)
    expect(panes.takes.value).toEqual({ ours: [], theirs: [] })
  })

  it('opens the result alone when the sides have nowhere to go', () => {
    const { panes, merge, bench } = scene(['merged'])
    panes.create()
    expect(bench.made.map((editor) => editor.isReadOnly)).toEqual([false])
    expect(panes.takes.value).toEqual({ ours: [], theirs: [] })
    panes.take(0, 'theirs')
    expect(merge.merged).toBe('head\nreplicas: 9\nmid\ntail\n')
  })

  it('opens the panes once', () => {
    const { panes, bench } = scene(ALL)
    panes.create()
    panes.create()
    expect(bench.made).toHaveLength(3)
  })

  it("closes the panes when the result's place goes, and reopens them with what was settled", async () => {
    const { panes, bench, containers } = scene(ALL)
    panes.create()
    panes.take(0, 'theirs')
    containers.merged.value = null
    await nextTick()
    expect(bench.made.map((editor) => editor.isDisposed())).toEqual([true, true, true])
    containers.merged.value = document.createElement('div')
    await nextTick()
    expect(bench.made).toHaveLength(6)
    expect(classesOf(bench.made[4])).toEqual(['merge-region resolved', 'merge-region'])
  })

  it('repaints in a theme it is switched to', async () => {
    const { panes, bench } = scene(ALL)
    panes.create()
    bench.theme.value = 'dark'
    await nextTick()
    expect(bench.themeApplications()).toBe(2)
    expect(classesOf(bench.made[1])).toEqual(['merge-region current', 'merge-region'])
  })

  it('closes the panes with the view', () => {
    const { panes, bench, mounted } = scene(ALL)
    panes.create()
    mounted.unmount()
    expect(bench.made.map((editor) => editor.isDisposed())).toEqual([true, true, true])
  })

  it('draws a region it holds no anchor for on the first line', async () => {
    const { panes, merge, bench } = scene(ALL)
    panes.create()
    const conflict = '<<<<<<< HEAD\nours\n=======\ntheirs\n>>>>>>> feature\n'
    merge.begin({ content: `a\n${conflict}b\n${conflict}c\n${conflict}d\n` })
    await nextTick()
    const [first] = bench.made[1]?.decorations() ?? []
    expect(bench.made[1]?.decorations()).toHaveLength(3)
    expect(first?.range).toEqual({
      startLineNumber: 1,
      startColumn: 1,
      endLineNumber: 1,
      endColumn: 1
    })
  })
})
