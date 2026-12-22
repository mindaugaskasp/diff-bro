import { describe, expect, it, vi } from 'vitest'
import ToolRegex from '../../../../../src/Modules/TextTools/Renderer/Regex/ToolRegex.vue'
import {
  type Panel,
  buttonNamed,
  clipboard,
  copyText,
  isTicked,
  mountPart,
  press,
  textOf,
  typeInto
} from '../ToolPanel/toolPanel'

const PATTERN = 'input[aria-label="Regular expression"]'
const SUBJECT = 'textarea.tre-in'
const REPLACEMENT = 'input[aria-label="Replacement"]'

const segments = (panel: Panel): string[] =>
  panel.findAll('.tre-out span').map((segment) => `${segment.className}:${segment.textContent}`)

const groups = (panel: Panel): string[] =>
  panel
    .findAll('.tre-group')
    .map(
      (group) =>
        `${textOf(group.querySelector('.tre-gname'))}=${textOf(group.querySelector('.tre-gval'))}`
    )

async function search(panel: Panel, pattern: string, subject: string): Promise<void> {
  await typeInto(panel, PATTERN, pattern)
  await typeInto(panel, SUBJECT, subject)
}

const flag = (panel: Panel, letter: string): HTMLButtonElement =>
  panel.find(`.tre-flag[data-flag="${letter}"]`, HTMLButtonElement)

async function pressFlag(panel: Panel, letter: string): Promise<void> {
  flag(panel, letter).click()
  await panel.settle()
}

describe('ToolRegex', () => {
  it('shows the subject plain until there is a pattern', async () => {
    const panel = mountPart(ToolRegex, { copyText, isCompact: true })
    expect(panel.find('.tre').classList.contains('compact')).toBe(true)
    await typeInto(panel, SUBJECT, 'abc')
    expect(segments(panel)).toEqual([':abc'])
    expect(textOf(panel.find('.tre-bh'))).toBe('0 matches')
  })

  it('highlights each match, and lists the groups of the first', async () => {
    const panel = mountPart(ToolRegex, { copyText })
    await search(panel, '(a)|(b)', 'xab')
    expect(segments(panel)).toEqual([':x', 'hit:a', 'hit:b'])
    expect(textOf(panel.find('.tre-bh'))).toBe('2 matches')
    expect(groups(panel)).toEqual(['1=a', '2=—'])
  })

  it('lists no groups for a pattern that has none', async () => {
    const panel = mountPart(ToolRegex, { copyText })
    await search(panel, 'a', 'a')
    expect(panel.root.querySelector('.tre-groups')).toBeNull()
  })

  it('turns flags on and off', async () => {
    const panel = mountPart(ToolRegex, { copyText })
    await search(panel, 'A', 'a')
    expect(flag(panel, 'g').getAttribute('aria-pressed')).toBe('true')
    await pressFlag(panel, 'i')
    expect(flag(panel, 'i').classList.contains('on')).toBe(true)
    expect(segments(panel)).toEqual(['hit:a'])
    await pressFlag(panel, 'i')
    expect(flag(panel, 'i').getAttribute('aria-pressed')).toBe('false')
    expect(segments(panel)).toEqual([':a'])
  })

  it('names each flag beside its letter, and in its tip', () => {
    const panel = mountPart(ToolRegex, { copyText })
    const chips = panel.findAll('.tre-flag')
    expect(chips.map((chip) => textOf(chip))).toEqual([
      'g Global',
      'i Ignore case',
      'm Multiline',
      's Dot matches newline',
      'u Unicode',
      'y Sticky'
    ])
    expect(panel.find(PATTERN).getAttribute('placeholder')).toBe('Pattern')
    expect(chips.map((chip) => textOf(chip.querySelector('.tre-flag-key.mono')))).toEqual([
      'g',
      'i',
      'm',
      's',
      'u',
      'y'
    ])
    expect(chips.map((chip) => chip.dataset['tip'])).toEqual([
      'Global — find every match',
      'Ignore case — A matches a',
      'Multiline — ^ and $ match at every line',
      'Dot matches newline — . also matches a line break',
      'Unicode — match whole code points',
      'Sticky — match only where the last match ended'
    ])
  })

  it('says why a pattern does not compile', async () => {
    const panel = mountPart(ToolRegex, { copyText })
    await search(panel, '(', 'a')
    expect(textOf(panel.find('.tre-err'))).toMatch(/Invalid regular expression/)
    expect(panel.root.querySelector('.tre-out')).toBeNull()
  })

  it('warns when only the first matches are shown', async () => {
    const panel = mountPart(ToolRegex, { copyText })
    await search(panel, 'a', 'a'.repeat(5001))
    expect(textOf(panel.find('.tre-warn'))).toBe('first matches only')
  })

  it('warns when a slow pattern was stopped early', async () => {
    const panel = mountPart(ToolRegex, { copyText })
    await typeInto(panel, PATTERN, 'a')
    let clock = 0
    const slowClock = vi.spyOn(Date, 'now').mockImplementation(() => {
      clock += 300
      return clock
    })
    await typeInto(panel, SUBJECT, 'aa')
    slowClock.mockRestore()
    expect(textOf(panel.find('.tre-warn'))).toBe(
      'this pattern is too slow on this input — stopped early'
    )
  })

  it('previews and copies the replaced text', async () => {
    const panel = mountPart(ToolRegex, { copyText })
    await search(panel, '(\\w)@', 'a@ b@')
    expect(panel.root.querySelector('.tre-preview')).toBeNull()
    await typeInto(panel, REPLACEMENT, '$1!')
    expect(panel.find('pre.tre-preview').textContent).toBe('a! b!')
    await press(panel, 'Copy')
    expect(clipboard.copied).toEqual(['a! b!'])
    expect(isTicked(buttonNamed(panel, 'Copy'))).toBe(true)
  })
})
