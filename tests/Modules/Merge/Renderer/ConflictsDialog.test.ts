import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import ConflictsDialog from '../../../../src/Modules/Merge/Renderer/ConflictsDialog.vue'
import type { ConflictsStore } from '../../../../src/Modules/Merge/Renderer/ConflictsStore'
import { createConflictsStore } from '../../../../src/Modules/Merge/Renderer/createConflictsStore'
import { createMergeStore } from '../../../../src/Modules/Merge/Renderer/createMergeStore'
import type { MergeStore } from '../../../../src/Modules/Merge/Renderer/MergeStore'
import { mountComponent } from '../../../Shared/Ui/mountComponent'
import { type Main, RAW, SHOWN, type View, clientOver, newMain, row } from './mergeScene'

interface Scene {
  readonly main: Main
  readonly merge: MergeStore
  readonly conflicts: ConflictsStore
  readonly mounted: View
}

const ROWS = [row('a.txt'), row('b.txt'), row('c.txt', 'done')]
const OPENED = { fileName: 'b.txt', content: RAW, position: 2, total: 3 }

function scene(names: { oursName?: string; theirsName?: string } = {}): Scene {
  const pinia = createPinia()
  setActivePinia(pinia)
  const main = newMain()
  const client = clientOver(main)
  const merge = createMergeStore({ client })()
  const conflicts = createConflictsStore({ client })()
  merge.begin({ ...SHOWN, ...names })
  conflicts.begin({ conflicts: ROWS, at: 0 })
  const { find, findAll, settle, unmount } = mountComponent(
    ConflictsDialog,
    { merge, conflicts },
    { pinia }
  )
  return { main, merge, conflicts, mounted: { find, findAll, settle, unmount } }
}

const click = (mounted: Scene['mounted'], selector: string): void => {
  mounted.find(selector).click()
}

describe('ConflictsDialog', () => {
  it('counts the files and those resolved, and names the branches on both sides', () => {
    const { mounted } = scene({ oursName: 'main', theirsName: 'feature' })
    expect(mounted.find('[data-testid="conflicts-dialog"]').classList).toContain('dialog-backdrop')
    expect(mounted.find('.cf-tally').textContent).toBe('3 files · 1 resolved')
    expect(mounted.find('.cf-revs').textContent.trim()).toBe('main ← feature')
    expect(mounted.findAll('.cf-row')).toHaveLength(3)
  })

  it.each([[{}], [{ oursName: 'main' }]])(
    'names no branches unless both are known: %j',
    (names) => {
      expect(scene(names).mounted.findAll('.cf-revs')).toEqual([])
    }
  )

  it('opens a row in the view and puts the list away', async () => {
    const { main, merge, conflicts, mounted } = scene()
    main.opened = OPENED
    conflicts.show()
    click(mounted, '[data-testid="conflict-row-b.txt"]')
    await mounted.settle()
    expect(main.asked).toEqual(['open 1'])
    expect([merge.fileName, merge.position, conflicts.at, conflicts.isOpen]).toEqual([
      'b.txt',
      2,
      1,
      false
    ])
  })

  it('resolves the row it is on, and offers nothing to resolve on a resolved one', async () => {
    const { main, merge, mounted } = scene()
    main.opened = OPENED
    click(mounted, '[data-testid="conflict-row-c.txt"]')
    await mounted.settle()
    expect(mounted.find('[data-testid="conflicts-resolve"]').hasAttribute('disabled')).toBe(true)
    expect(main.asked).toEqual([])
    click(mounted, '[data-testid="conflict-row-b.txt"]')
    await mounted.settle()
    click(mounted, '[data-testid="conflicts-resolve"]')
    await mounted.settle()
    click(mounted, '[data-testid="conflicts-resolve"]')
    await mounted.settle()
    expect(main.asked).toEqual(['open 1', 'open 1', 'open 1'])
    expect(merge.fileName).toBe('b.txt')
  })

  it('says why a row could not be opened, and leaves the view as it was', async () => {
    const { main, merge, mounted } = scene()
    expect(mounted.findAll('[data-testid="conflicts-error"]')).toEqual([])
    click(mounted, '[data-testid="conflict-row-a.txt"]')
    await mounted.settle()
    expect(main.asked).toEqual(['open 0'])
    expect(mounted.find('[data-testid="conflicts-error"]').textContent).toBe(
      'That file cannot be opened as text. Answer it with Yours or Theirs.'
    )
    expect(merge.fileName).toBe('')
  })

  it('closes the view when the row answered whole is the one it has open', async () => {
    const { main, merge, mounted } = scene()
    main.taken = { isCurrent: true }
    click(mounted, '[data-testid="conflict-theirs-b.txt"]')
    await mounted.settle()
    expect(main.asked).toEqual(['take 1 theirs', 'rows'])
    expect([merge.isOpen, merge.isSaved]).toEqual([false, true])
  })

  it('keeps the view when another row is answered whole', async () => {
    const { merge, conflicts, mounted } = scene()
    click(mounted, '[data-testid="conflict-ours-a.txt"]')
    await mounted.settle()
    expect([merge.isOpen, conflicts.at]).toEqual([true, 0])
  })

  it.each([
    ['gone', 'git no longer calls that file conflicted, so nothing was written.'],
    ['failed', 'That side could not be read out of the index.']
  ] as const)('says why a side was not taken: %s', async (taken, said) => {
    const { main, mounted } = scene()
    main.taken = taken
    click(mounted, '[data-testid="conflict-ours-a.txt"]')
    await mounted.settle()
    expect(mounted.find('[data-testid="conflicts-error"]').textContent).toBe(said)
  })

  it('is put away by its close button, its cross and Escape, every time', async () => {
    const { conflicts, mounted } = scene()
    const isPutAwayBy = async (act: () => void): Promise<boolean> => {
      conflicts.show()
      await mounted.settle()
      act()
      return conflicts.isDismissed
    }
    const closing = [
      (): void => {
        click(mounted, '[data-testid="conflicts-close"]')
      },
      (): void => {
        click(mounted, '.dialog-close')
      },
      (): void => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
      }
    ]
    const dismissed: boolean[] = []
    for (const act of [...closing, ...closing]) dismissed.push(await isPutAwayBy(act))
    expect(dismissed).toEqual([true, true, true, true, true, true])
  })
})
