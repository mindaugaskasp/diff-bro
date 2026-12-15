import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import ToolBase64 from '../../../../../src/Modules/TextTools/Renderer/Base64/ToolBase64.vue'
import { clearToolDrafts } from '../../../../../src/Modules/TextTools/Renderer/ToolPanel/clearToolDrafts'
import { TOOL_OUTPUT_OFFER } from '../../../../../src/Modules/TextTools/Renderer/ToolPanel/toolOutputOffer'
import { type Mounted, mountComponent } from '../../../../Shared/Ui/mountComponent'

type Panel = Omit<Mounted<object>, 'setProps'>

const copied: string[] = []

const accepting = (text: string): Promise<{ ok: boolean }> => {
  copied.push(text)
  return Promise.resolve({ ok: true })
}

afterEach(() => {
  clearToolDrafts()
  copied.length = 0
})

function mountPanel(isCompact?: boolean): Panel {
  const { root, pinia, emissions, find, findAll, settle, unmount } = mountComponent(
    ToolBase64,
    isCompact === undefined ? { copyText: accepting } : { copyText: accepting, isCompact }
  )
  return { root, pinia, emissions, find, findAll, settle, unmount }
}

async function type(panel: Panel, text: string): Promise<void> {
  const input = panel.find('textarea.tb-in', HTMLTextAreaElement)
  input.value = text
  input.dispatchEvent(new Event('input'))
  await nextTick()
}

async function pick(panel: Panel, label: string): Promise<void> {
  panel
    .findAll('.seg-opt')
    .find((option) => option.textContent.trim() === label)
    ?.click()
  await nextTick()
}

async function tick(panel: Panel, index: number): Promise<void> {
  panel.findAll('.tb-chk input')[index]?.click()
  await nextTick()
}

const output = (panel: Panel): string => panel.find('pre.tb-text').textContent

describe('ToolBase64', () => {
  it('encodes what is typed and counts bytes against characters', async () => {
    const panel = mountPanel()
    expect(panel.find('textarea').getAttribute('placeholder')).toBe('Text to encode…')
    expect(panel.root.querySelector('.tb-count')).toBeNull()
    await type(panel, 'hi?>')
    expect(output(panel)).toBe('aGk/Pg==')
    expect(panel.find('.tb-count').textContent).toBe('· 4 B → 8 chars')
  })

  it('encodes URL-safe and wrapped when those options are ticked', async () => {
    const panel = mountPanel()
    await type(panel, 'hi?>'.repeat(20))
    await tick(panel, 0)
    expect(output(panel)).not.toContain('/')
    expect(output(panel)).toContain('_')
    await tick(panel, 1)
    expect(output(panel).split('\n')[0]).toHaveLength(76)
  })

  it('decodes in decode mode, without the encode options', async () => {
    const panel = mountPanel()
    await pick(panel, 'Decode')
    expect(panel.find('textarea').getAttribute('placeholder')).toBe('Base64 to decode…')
    expect(panel.root.querySelector('.tb-opts')).toBeNull()
    await type(panel, 'aGVsbG8=')
    expect(output(panel)).toBe('hello')
    expect(panel.find('.tb-count').textContent).toBe('· 8 chars → 5 B')
  })

  it('says the input is not Base64 instead of showing a result', async () => {
    const panel = mountPanel()
    await pick(panel, 'Decode')
    await type(panel, '!!')
    expect(panel.find('p.tb-err').textContent).toBe(
      'Not valid Base64 (or not valid UTF-8 once decoded).'
    )
    expect(panel.root.querySelector('pre.tb-text')).toBeNull()
  })

  it('copies the result, ticks the button, and copies nothing when empty', async () => {
    vi.useFakeTimers()
    const panel = mountPanel(true)
    expect(panel.find('.tb').classList.contains('compact')).toBe(true)
    panel.find('button.tb-copy').click()
    await panel.settle()
    expect(copied).toEqual([])
    await type(panel, 'hi')
    panel.find('button.tb-copy').click()
    await panel.settle()
    expect(copied).toEqual(['aGk='])
    expect(panel.find('button.tb-copy svg path', SVGElement).getAttribute('d')).toBe(
      'M20 6 9 17l-5-5'
    )
    vi.useRealTimers()
  })

  it('offers its output for saving while mounted, as plain text', async () => {
    const panel = mountPanel()
    await type(panel, 'hi')
    expect(TOOL_OUTPUT_OFFER.value?.read()).toBe('aGk=')
    expect(TOOL_OUTPUT_OFFER.value?.language()).toBe('plaintext')
    panel.unmount()
    expect(TOOL_OUTPUT_OFFER.value).toBeNull()
  })

  it('keeps the draft for the next time the panel opens', async () => {
    const first = mountPanel()
    await type(first, 'kept')
    first.unmount()
    expect(mountPanel().find('textarea.tb-in', HTMLTextAreaElement).value).toBe('kept')
  })
})
