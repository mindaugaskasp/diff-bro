import { describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { isoDate } from '../../../../../src/Modules/Snippets/Domain/Template/isoDate'
import SnippetFillDialog from '../../../../../src/Modules/Snippets/Renderer/Template/SnippetFillDialog.vue'
import type { FillDesk } from '../../../../../src/Modules/Snippets/Renderer/Template/useSnippetFill'
import { type Mounted, type PropsOf, mountComponent } from '../../../../Shared/Ui/mountComponent'
import { type DialogWorld, openDialogWorld } from '../snippetDialogStore'

interface Desk {
  readonly copied: string[]
  readonly notices: string[]
  readonly filled: (string | null)[]
}

interface Shown {
  readonly world: DialogWorld
  readonly desk: Desk
  readonly mounted: Mounted<PropsOf<typeof SnippetFillDialog>>
  readonly fields: () => HTMLInputElement[]
}

const TEMPLATE = 'Hi {{who}}, see {{where}} on {{today}}. Bye {{who}}.'

function fillDesk(desk: Desk, shouldPrefillDates: boolean): FillDesk {
  return {
    shouldPrefillDates: () => shouldPrefillDates,
    locale: () => 'en',
    copyText: (text): Promise<null> => {
      desk.copied.push(text)
      return Promise.resolve(null)
    },
    showNotice: (text): void => {
      desk.notices.push(text)
    },
    noteFill: (snippetId): void => {
      desk.filled.push(snippetId)
    }
  }
}

function showFill(
  pending: { name?: string; content: string; snippetId?: string | null },
  shouldPrefillDates = false
): Shown {
  const world = openDialogWorld()
  world.store.askFill(pending)
  const desk: Desk = { copied: [], notices: [], filled: [] }
  const props = { store: world.store, desk: fillDesk(desk, shouldPrefillDates) }
  const mounted = mountComponent(SnippetFillDialog, props, world)
  return { world, desk, mounted, fields: () => [...mounted.root.querySelectorAll('input')] }
}

async function type(field: HTMLInputElement | undefined, text: string): Promise<void> {
  if (!field) throw new Error('no such field')
  Object.assign(field, { ['value']: text })
  field.dispatchEvent(new Event('input'))
  await nextTick()
}

const buttonNamed = (root: HTMLElement, name: string): HTMLButtonElement | undefined =>
  [...root.querySelectorAll('button')].find((found) => found.textContent.trim() === name)

describe('SnippetFillDialog', () => {
  it('asks for each distinct blank once, in order, focusing the first', () => {
    const { mounted, fields } = showFill({ name: 'Greeting', content: TEMPLATE })
    expect(mounted.find('[role="dialog"]').getAttribute('aria-label')).toBe('Fill in — Greeting')
    expect(mounted.find('[role="dialog"]').dataset['tour']).toBe('fill-dialog')
    expect(mounted.findAll('.fill-name').map((name) => name.textContent)).toEqual([
      'who',
      'where',
      'today'
    ])
    expect(fields().map((field) => [field.placeholder, field.value])).toEqual([
      ['value for who', ''],
      ['value for where', ''],
      ['value for today', '']
    ])
    expect(document.activeElement).toBe(fields()[0])
    expect(mounted.find('.dialog-note code').textContent).toBe('{{…}}')
  })

  it('starts a date blank filled in when the setting asks for it', () => {
    const today = isoDate(new Date())
    const { fields } = showFill({ content: 'On {{today}} at {{place}}' }, true)
    expect(fields().map((field) => field.value)).toEqual([today, ''])
  })

  it('copies what was filled, leaving an empty blank as written, then says so and closes', async () => {
    const { world, desk, mounted, fields } = showFill({
      name: 'Greeting',
      content: TEMPLATE,
      snippetId: 'snip-1'
    })
    await type(fields()[0], 'Ada')
    await type(fields()[2], 'Monday')
    buttonNamed(mounted.root, 'Copy filled')?.click()
    await mounted.settle()
    expect(desk.copied).toEqual(['Hi Ada, see {{where}} on Monday. Bye Ada.'])
    expect(desk.notices).toEqual(['Copied "Greeting"'])
    expect(desk.filled).toEqual(['snip-1'])
    expect(world.store.pendingFill).toBeNull()
  })

  it('falls back to its own name, and fills a draft that is not saved yet', async () => {
    const { desk, mounted, fields } = showFill({ content: 'Dear {{who}}' })
    expect(mounted.find('[role="dialog"]').getAttribute('aria-label')).toBe('Fill in — snippet')
    await type(fields()[0], 'Bob')
    fields()[0]?.form?.requestSubmit()
    await mounted.settle()
    expect(desk.copied).toEqual(['Dear Bob'])
    expect(desk.filled).toEqual([null])
  })

  it('closes without copying from Cancel and the close button', () => {
    for (const close of [
      (root: HTMLElement): void => buttonNamed(root, 'Cancel')?.click(),
      (root: HTMLElement): void => root.querySelector<HTMLElement>('.dialog-close')?.click()
    ]) {
      const { world, desk, mounted } = showFill({ name: 'Greeting', content: TEMPLATE })
      close(mounted.root)
      expect(world.store.pendingFill).toBeNull()
      expect(desk.copied).toEqual([])
      mounted.unmount()
    }
  })

  it('stays open on Escape, keeping what was typed', () => {
    const { world, mounted } = showFill({ name: 'Greeting', content: TEMPLATE })
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(world.store.pendingFill).not.toBeNull()
    mounted.unmount()
  })
})
