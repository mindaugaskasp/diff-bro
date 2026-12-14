import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import TemplateTagsPopover from '../../../../../src/Modules/Snippets/Renderer/Template/TemplateTagsPopover.vue'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'

const NEW_YEARS_EVE = new Date(2026, 11, 31, 9, 5)

function showTags(fills?: string[]): HTMLElement {
  const props = fills === undefined ? { locale: 'en' } : { fills, locale: 'en' }
  return mountComponent(TemplateTagsPopover, props).root
}

const trigger = (root: HTMLElement): HTMLButtonElement =>
  root.querySelector('button.tt-trigger') ?? document.createElement('button')
const popover = (root: HTMLElement): HTMLElement | null => root.querySelector('.tt-pop')
const hoverZone = (root: HTMLElement): HTMLElement =>
  root.querySelector('.tt') ?? document.createElement('span')

async function send(root: HTMLElement, event: Event): Promise<void> {
  hoverZone(root).dispatchEvent(event)
  await nextTick()
}

const builtinRows = (root: HTMLElement): string[][] =>
  [...root.querySelectorAll('.tt-row')].map((row) => [
    row.querySelector('.tt-tag')?.textContent ?? '',
    row.querySelector('.tt-value')?.textContent ?? '',
    row.getAttribute('data-tip') ?? ''
  ])

describe('TemplateTagsPopover', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('is named for the tags when the snippet has no blanks, and counts them when it does', () => {
    expect(trigger(showTags()).textContent).toContain('Template tags')
    expect(trigger(showTags(['who'])).textContent).toContain('1 template tag')
    expect(trigger(showTags(['who', 'where'])).textContent).toContain('2 template tags')
  })

  it('lists the snippet blanks and every built-in tag with what it reads now', async () => {
    vi.useFakeTimers({ now: NEW_YEARS_EVE })
    const root = showTags(['who', 'where'])
    expect(popover(root)).toBeNull()
    await send(root, new MouseEvent('mouseenter'))
    expect(trigger(root).getAttribute('aria-expanded')).toBe('true')
    expect(trigger(root).classList.contains('on')).toBe(true)
    expect(popover(root)?.getAttribute('aria-label')).toBe('Template tags')
    expect([...root.querySelectorAll('.tt-chip')].map((chip) => chip.textContent)).toEqual([
      '{{who}}',
      '{{where}}'
    ])
    expect(builtinRows(root).slice(0, 4)).toEqual([
      ['{{today}}', '2026-12-31', 'today’s date'],
      ['{{time}}', '09:05', 'the time now'],
      ['{{now}}', '2026-12-31 09:05', 'date and time'],
      ['{{yesterday}}', '2026-12-30', 'yesterday’s date']
    ])
    expect(builtinRows(root)).toHaveLength(9)
  })

  it('shows no blanks when the snippet has none', async () => {
    const root = showTags()
    await send(root, new FocusEvent('focusin'))
    expect(popover(root)?.textContent).toContain('Type {{name}} anywhere to add one.')
    expect(root.querySelector('.tt-fills')).toBeNull()
  })

  it('reads the clock again on each opening', async () => {
    vi.useFakeTimers({ now: NEW_YEARS_EVE })
    const root = showTags()
    trigger(root).click()
    await nextTick()
    await send(root, new FocusEvent('focusout'))
    vi.advanceTimersByTime(200)
    await nextTick()
    expect(popover(root)).toBeNull()
    vi.setSystemTime(new Date(2027, 0, 1, 0, 30))
    await send(root, new MouseEvent('mouseenter'))
    expect(builtinRows(root)[0]).toEqual(['{{today}}', '2027-01-01', 'today’s date'])
  })

  it('stays open through a brief leave, so the pointer can reach it', async () => {
    vi.useFakeTimers()
    const root = showTags()
    await send(root, new MouseEvent('mouseenter'))
    await send(root, new MouseEvent('mouseleave'))
    vi.advanceTimersByTime(50)
    await send(root, new MouseEvent('mouseenter'))
    vi.advanceTimersByTime(200)
    await nextTick()
    expect(popover(root)).not.toBeNull()
  })

  it('closes on Escape', async () => {
    const root = showTags()
    await send(root, new MouseEvent('mouseenter'))
    await send(root, new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(popover(root)).toBeNull()
    expect(trigger(root).getAttribute('aria-expanded')).toBe('false')
  })
})
