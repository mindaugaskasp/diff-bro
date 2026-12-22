import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import type { ConflictsStore } from '../../../../src/Modules/Merge/Renderer/ConflictsStore'
import { createConflictsStore } from '../../../../src/Modules/Merge/Renderer/createConflictsStore'
import { createMergeStore } from '../../../../src/Modules/Merge/Renderer/createMergeStore'
import type { MergeShown, MergeStore } from '../../../../src/Modules/Merge/Renderer/MergeStore'
import MergeView from '../../../../src/Modules/Merge/Renderer/MergeView.vue'
import { mountComponent } from '../../../Shared/Ui/mountComponent'
import {
  type Bench,
  type Main,
  SHOWN,
  type View,
  clientOver,
  newBench,
  newMain,
  row
} from './mergeScene'

interface Scene {
  readonly main: Main
  readonly merge: MergeStore
  readonly conflicts: ConflictsStore
  readonly bench: Bench
  readonly kept: unknown[]
  readonly mounted: View
}

function scene(shown: MergeShown = SHOWN, walk: readonly ReturnType<typeof row>[] = []): Scene {
  const pinia = createPinia()
  setActivePinia(pinia)
  const main = newMain()
  const client = clientOver(main)
  const [merge, conflicts] = [createMergeStore({ client })(), createConflictsStore({ client })()]
  merge.begin(shown)
  if (walk.length > 0) conflicts.begin({ conflicts: walk, at: 0 })
  const bench = newBench()
  const kept: unknown[] = []
  const persistence = {
    restore: (): unknown => null,
    persist: (...[, state]: [string, unknown]): void => void kept.push(state)
  }
  const props = { merge, conflicts, workbench: bench.workbench, persistence }
  const { find, findAll, settle, unmount } = mountComponent(MergeView, props, { pinia })
  return { main, merge, conflicts, bench, kept, mounted: { find, findAll, settle, unmount } }
}

const press = (mounted: Scene['mounted'], testId: string): void => {
  mounted.find(`[data-testid="${testId}"]`).click()
}
const textsOf = (mounted: Scene['mounted'], selector: string): string[] =>
  mounted.findAll(selector).map((element) => element.textContent.trim())
const pressStep = (isBack = false): void => {
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'F7', shiftKey: isBack }))
}

describe('MergeView', () => {
  it('opens the three panes on the file, and names the branches git knows', () => {
    const { bench, mounted } = scene({ ...SHOWN, fileName: 'a.txt', oursName: 'main' })
    expect(mounted.find('.merge-file').textContent).toBe('a.txt')
    expect(bench.made.map((editor) => editor.isReadOnly)).toEqual([true, false, true])
    expect(textsOf(mounted, '.merge-rev')).toEqual(['from main'])
    expect(mounted.findAll('[data-testid="merge-walk"]')).toEqual([])
    expect(mounted.findAll('.merge-note')).toEqual([])
  })

  it('heads the panes Yours, Result and Theirs, and says where to edit', () => {
    const { mounted } = scene()
    expect(textsOf(mounted, '.merge-head')).toEqual(['Yours', 'Result edit here', 'Theirs'])
    expect(textsOf(mounted, '.merge-hint')).toEqual(['edit here'])
  })

  it('names their branch too', () => {
    const { mounted } = scene({ ...SHOWN, oursName: 'main', theirsName: 'feature' })
    expect(textsOf(mounted, '.merge-rev')).toEqual(['from main', 'from feature'])
  })

  it.each([
    ['markers that never close', { content: 'a\n<<<<<<< HEAD\nb\n' }, 'do not close'],
    [
      'mixed line endings',
      { ...SHOWN, content: SHOWN.content.replace('head\n', 'head\r\n') },
      'CRLF'
    ]
  ])('warns of a file with %s', (...[, shown, said]) => {
    expect(scene(shown).mounted.find('.merge-note').textContent).toContain(said)
  })

  it('steps through the regions by button and by F7, and brings each into view', async () => {
    const { merge, bench, mounted } = scene()
    press(mounted, 'merge-next')
    await mounted.settle()
    press(mounted, 'merge-next')
    pressStep()
    pressStep(true)
    expect(merge.at).toBe(0)
    expect(bench.made[1]?.revealedLines()).toEqual([4, 2, 4, 2])
    mounted.unmount()
    pressStep()
    expect(merge.at).toBe(0)
  })

  it('takes a side for the region it is on, and for all of them', async () => {
    const { merge, mounted } = scene()
    press(mounted, 'merge-take-theirs')
    await mounted.settle()
    expect(merge.merged).toBe('head\nreplicas: 9\nmid\ntail\n')
    press(mounted, 'merge-all-ours')
    await mounted.settle()
    expect(merge.remaining()).toBe(0)
  })

  it('takes a region from the button beside it in either side', async () => {
    const { merge, mounted } = scene()
    await mounted.settle()
    press(mounted, 'merge-take-theirs-1')
    await mounted.settle()
    press(mounted, 'merge-take-ours-0')
    await mounted.settle()
    expect(merge.merged).toBe('head\nreplicas: 5\nmid\nadded by theirs\ntail\n')
    expect(merge.canSave()).toBe(true)
  })
})

const WALK = [row('a.txt'), row('b.txt'), row('c.txt', 'done')]

async function resolvedAll(mounted: Scene['mounted']): Promise<void> {
  press(mounted, 'merge-all-theirs')
  await mounted.settle()
}

describe('MergeView, once the file is decided', () => {
  it('writes it, and offers the list again while files are left', async () => {
    const { main, conflicts, mounted } = scene(SHOWN, WALK)
    conflicts.hide()
    main.rows = [row('a.txt', 'done'), row('b.txt'), row('c.txt', 'done')]
    expect(mounted.find('[data-testid="merge-save"]').hasAttribute('disabled')).toBe(true)
    await resolvedAll(mounted)
    press(mounted, 'merge-save')
    await mounted.settle()
    expect(main.asked).toEqual([`save head\nreplicas: 9\nmid\nadded by theirs\ntail\n`, 'rows'])
    expect(conflicts.isOpen).toBe(true)
  })

  it('writes it, and ends the walk when no file is left', async () => {
    const { main, conflicts, mounted } = scene(SHOWN, WALK)
    main.rows = WALK.map((listed) => ({ ...listed, state: 'done' as const, tally: 0 }))
    await resolvedAll(mounted)
    press(mounted, 'merge-save')
    await mounted.settle()
    expect(main.asked.slice(1)).toEqual(['rows', 'endWalk'])
    expect(conflicts.isLive).toBe(false)
  })

  it('writes it and asks for no list when no walk is under way', async () => {
    const { main, merge, mounted } = scene()
    await resolvedAll(mounted)
    press(mounted, 'merge-save')
    await mounted.settle()
    expect(main.asked).toHaveLength(1)
    expect(merge.isSaved).toBe(true)
  })

  it('asks for no list when the file could not be written', async () => {
    const { main, merge, mounted } = scene(SHOWN, WALK)
    main.isSaved = false
    await resolvedAll(mounted)
    press(mounted, 'merge-save')
    await mounted.settle()
    expect(main.asked).toHaveLength(1)
    expect([merge.isSaved, merge.error]).toEqual([false, 'write-failed'])
  })
})

describe('MergeView, backing out', () => {
  it('declines the file and ends the walk', async () => {
    const { main, merge, mounted } = scene(SHOWN, WALK)
    mounted.find('.merge-end .btn:not(.btn-primary)').click()
    await mounted.settle()
    expect(main.asked).toEqual(['cancel', 'endWalk'])
    expect(merge.isOpen).toBe(false)
  })

  it('declines the file with no walk to end', async () => {
    const { main, mounted } = scene()
    mounted.find('.merge-end .btn:not(.btn-primary)').click()
    await mounted.settle()
    expect(main.asked).toEqual(['cancel'])
  })
})

describe('MergeView, around the panes', () => {
  it('says where the file sits in the walk, and brings the list back', async () => {
    const { conflicts, mounted } = scene({ ...SHOWN, position: 2, total: 3 }, WALK)
    conflicts.dismiss()
    await mounted.settle()
    const walk = mounted.find('[data-testid="merge-walk"]')
    expect([walk.textContent.trim(), walk.hasAttribute('disabled')]).toEqual(['2 of 3', false])
    walk.click()
    await mounted.settle()
    conflicts.dismiss()
    await mounted.settle()
    mounted.find('[data-testid="merge-walk"]').click()
    expect(conflicts.isOpen).toBe(true)
  })

  it('offers no way back to a list that is gone', () => {
    const { mounted } = scene({ ...SHOWN, position: 2, total: 3 })
    expect(mounted.find('[data-testid="merge-walk"]').hasAttribute('disabled')).toBe(true)
  })

  it('widens a pane from either grip and keeps the split when it is let go', async () => {
    const { kept, mounted } = scene()
    const grips = mounted.findAll('.merge-grip')
    for (const grip of [...grips, ...grips]) {
      grip.dispatchEvent(new MouseEvent('pointerdown', { clientX: 300 }))
      await mounted.settle()
      expect(mounted.find('.merge-panes').classList.contains('resizing')).toBe(true)
      window.dispatchEvent(new MouseEvent('pointerup'))
      await mounted.settle()
    }
    expect(kept).toHaveLength(4)
    expect(mounted.find('.merge-panes').classList.contains('resizing')).toBe(false)
  })
})
