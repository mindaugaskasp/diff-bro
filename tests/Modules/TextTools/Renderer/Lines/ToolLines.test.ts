import { describe, expect, it } from 'vitest'
import ToolLines from '../../../../../src/Modules/TextTools/Renderer/Lines/ToolLines.vue'
import { TOOL_OUTPUT_OFFER } from '../../../../../src/Modules/TextTools/Renderer/ToolPanel/toolOutputOffer'
import {
  type Panel,
  buttonNamed,
  clipboard,
  isTicked,
  mountPart,
  copyText,
  press,
  textOf,
  toggle,
  typeInto
} from '../ToolPanel/toolPanel'

const output = (panel: Panel): string => panel.find('pre.tln-text').textContent
const summary = (panel: Panel): string => textOf(panel.find('.tool-count'))

async function fill(panel: Panel, label: string, text: string): Promise<void> {
  await typeInto(panel, `[aria-label="${label}"]`, text)
}

async function tick(panel: Panel, label: string): Promise<void> {
  const box = panel
    .findAll('label.tln-chk')
    .find((candidate) => textOf(candidate) === label)
    ?.querySelector('input')
  if (!box) throw new Error(`no ${label} box`)
  await toggle(box)
}

describe('ToolLines fields', () => {
  it('name what they want, with no ellipsis', () => {
    const panel = mountPart(ToolLines, { copyText })
    expect(
      panel.findAll('.tln-build input.tln-field').map((field) => field.getAttribute('placeholder'))
    ).toEqual([
      'Split by, e.g. ", " (blank = lines)',
      'Find',
      'Replace with',
      'Prefix',
      'Suffix',
      'Join with, e.g. ,'
    ])
  })

  it('sit in one grid: the split field, then Find over Prefix down to the two boxes', () => {
    const panel = mountPart(ToolLines, { copyText })
    const cells = [...panel.find('.tln-build').children].map(
      (cell) => cell.getAttribute('aria-label') ?? textOf(cell)
    )
    expect(cells).toEqual([
      'Split by',
      'Find',
      'Replace',
      'TextWordRegex',
      'Ignore case',
      'Prefix',
      'Suffix',
      'Separator',
      'One per line'
    ])
    expect(panel.find('.tln-build > .tln-split').getAttribute('aria-label')).toBe('Split by')
    expect(panel.find('.tln-build > .tln-modes').classList.contains('seg-field')).toBe(true)
  })
})

describe('ToolLines', () => {
  it('counts no lines for no text', () => {
    const panel = mountPart(ToolLines, { copyText, isCompact: true })
    expect(panel.find('.tln').classList.contains('compact')).toBe(true)
    expect(output(panel)).toBe('')
    expect(summary(panel)).toBe('· 0 → 0 lines')
  })

  it('trims, drops blanks, dedupes and sorts, counting the duplicates', async () => {
    const panel = mountPart(ToolLines, { copyText })
    await fill(panel, 'Lines', ' b\n\na\nb ')
    await tick(panel, 'Trim')
    await tick(panel, 'Drop blanks')
    await tick(panel, 'Dedupe')
    expect(output(panel)).toBe('b\na')
    expect(summary(panel)).toBe('· 4 → 2 lines · 1 dup')
    await press(panel, 'A→Z')
    expect(output(panel)).toBe('a\nb')
    await press(panel, 'Z→A')
    expect(output(panel)).toBe('b\na')
  })

  it('splits by a delimiter, wraps each line, and joins them', async () => {
    const panel = mountPart(ToolLines, { copyText })
    await fill(panel, 'Lines', 'a, b')
    await fill(panel, 'Split by', ', ')
    await fill(panel, 'Prefix', "'")
    await fill(panel, 'Suffix', "'")
    await fill(panel, 'Separator', ',')
    expect(output(panel)).toBe("'a',\n'b'")
    await tick(panel, 'One per line')
    expect(output(panel)).toBe("'a','b'")
    expect(summary(panel)).toBe('· 2 → 2 lines')
  })

  it('finds and replaces as text, as a whole word, or as a regex, in any case', async () => {
    const panel = mountPart(ToolLines, { copyText })
    await fill(panel, 'Lines', 'cat catalog\nCat')
    await fill(panel, 'Find', 'cat')
    await fill(panel, 'Replace', 'dog')
    expect(output(panel)).toBe('dog dogalog\nCat')
    await press(panel, 'Word')
    expect(output(panel)).toBe('dog catalog\nCat')
    await tick(panel, 'Ignore case')
    expect(output(panel)).toBe('dog catalog\ndog')
    expect(summary(panel)).toBe('· 2 → 2 lines · 2 replaced')
    await press(panel, 'Regex')
    await fill(panel, 'Find', '^c(\\w+)')
    await fill(panel, 'Replace', '$1')
    expect(output(panel)).toBe('at catalog\nat')
  })

  it('says a regex it cannot read, and offers nothing then', async () => {
    const panel = mountPart(ToolLines, { copyText })
    await fill(panel, 'Lines', 'a')
    await press(panel, 'Regex')
    await fill(panel, 'Find', '(')
    expect(textOf(panel.find('.tln-err'))).toMatch(/^Invalid regular expression: /)
    expect(panel.root.querySelector('.tln-block')).toBeNull()
    expect(TOOL_OUTPUT_OFFER.value?.read()).toBe('')
  })

  it('copies the result and offers it as plain text', async () => {
    const panel = mountPart(ToolLines, { copyText })
    await fill(panel, 'Lines', 'one')
    await press(panel, 'Copy')
    expect(clipboard.copied).toEqual(['one'])
    expect(isTicked(buttonNamed(panel, 'Copy'))).toBe(true)
    expect(TOOL_OUTPUT_OFFER.value?.read()).toBe('one')
    expect(TOOL_OUTPUT_OFFER.value?.language()).toBe('plaintext')
  })
})
