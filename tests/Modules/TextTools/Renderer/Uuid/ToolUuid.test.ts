import { describe, expect, it, vi } from 'vitest'
import { TOOL_OUTPUT_OFFER } from '../../../../../src/Modules/TextTools/Renderer/ToolPanel/toolOutputOffer'
import ToolUuid from '../../../../../src/Modules/TextTools/Renderer/Uuid/ToolUuid.vue'
import {
  type Panel,
  buttonNamed,
  clipboard,
  isTicked,
  mountPart,
  copyText,
  press,
  textOf,
  typeInto
} from '../ToolPanel/toolPanel'

const EXAMPLE_V5 = 'cfbff0d1-9375-5685-968c-48ce8b15ae17'
const CANONICAL = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/

const shown = (panel: Panel): string => textOf(panel.find('.tu-out-v'))
const badge = (panel: Panel): string => textOf(panel.find('.tu-badge'))

async function pick(panel: Panel, label: string): Promise<void> {
  await press(panel, label)
  await panel.settle()
}

describe('ToolUuid', () => {
  it('opens on a fresh v4, and makes another on New', async () => {
    const panel = mountPart(ToolUuid, { copyText, isCompact: true })
    await panel.settle()
    expect(panel.find('.tu').classList.contains('compact')).toBe(true)
    const first = shown(panel)
    expect(first).toMatch(CANONICAL)
    expect(badge(panel)).toBe('v4 · RFC 4122')
    await pick(panel, 'New')
    expect(shown(panel)).not.toBe(first)
  })

  it('makes each time-based version on its pick', async () => {
    const panel = mountPart(ToolUuid, { copyText })
    for (const version of ['v1', 'v6', 'v7']) {
      await pick(panel, version)
      expect(badge(panel)).toBe(`${version} · RFC 4122`)
    }
  })

  it('derives v5 from a namespace and a name, without a New button', async () => {
    const panel = mountPart(ToolUuid, { copyText })
    await pick(panel, 'v5')
    expect(panel.findAll('button').some((button) => textOf(button) === 'New')).toBe(false)
    expect(panel.find('.tu-chip.on').textContent.trim()).toBe('DNS')
    await typeInto(panel, 'input[aria-label="Name"]', 'example.com')
    await vi.waitFor(() => {
      expect(shown(panel)).toBe(EXAMPLE_V5)
    })
    await pick(panel, 'URL')
    expect(panel.find('.tu-chip.on').textContent.trim()).toBe('URL')
    await vi.waitFor(() => {
      expect(badge(panel)).toBe('v5 · RFC 4122')
      expect(shown(panel)).not.toBe(EXAMPLE_V5)
    })
  })

  it('names its options and its fields in sentence case, and keeps the forms that show themselves', async () => {
    const panel = mountPart(ToolUuid, { copyText })
    expect(panel.findAll('.tu-opts .seg-opt').map((option) => option.textContent.trim())).toEqual([
      'Lower',
      'Upper',
      'Canonical',
      '32-hex',
      'URN',
      '{ }'
    ])
    expect(panel.find('input[aria-label="UUID"]').getAttribute('placeholder')).toBe(
      'Paste or generate a UUID'
    )
    await pick(panel, 'v5')
    expect(
      ['Name', 'Verify UUID'].map((label) =>
        panel.find(`input[aria-label="${label}"]`).getAttribute('placeholder')
      )
    ).toEqual(['Name — e.g. example.com', 'Verify a UUID against this namespace + name'])
  })

  it('takes a namespace typed by hand, which no chip names', async () => {
    const panel = mountPart(ToolUuid, { copyText })
    await pick(panel, 'v5')
    await typeInto(panel, 'input[aria-label="Name"]', 'example.com')
    await vi.waitFor(() => {
      expect(shown(panel)).toBe(EXAMPLE_V5)
    })
    await typeInto(panel, 'input[aria-label="Namespace UUID"]', EXAMPLE_V5)
    expect(panel.root.querySelector('.tu-chip.on')).toBeNull()
    await vi.waitFor(() => {
      expect(badge(panel)).toBe('v5 · RFC 4122')
      expect(shown(panel)).not.toBe(EXAMPLE_V5)
    })
  })

  it('checks a candidate against the namespace and name, in any form', async () => {
    const panel = mountPart(ToolUuid, { copyText })
    await pick(panel, 'v5')
    await typeInto(panel, 'input[aria-label="Name"]', 'example.com')
    await vi.waitFor(() => {
      expect(shown(panel)).toBe(EXAMPLE_V5)
    })
    expect(panel.root.querySelector('.tu-match')).toBeNull()
    await typeInto(panel, 'input[aria-label="Verify UUID"]', `{${EXAMPLE_V5.toUpperCase()}}`)
    expect(textOf(panel.find('.tu-match.ok'))).toBe('match')
    await typeInto(panel, 'input[aria-label="Verify UUID"]', '00000000-0000-5000-8000-000000000000')
    expect(textOf(panel.find('.tu-match'))).toBe('no match')
    expect(panel.find('.tu-match').classList.contains('ok')).toBe(false)
  })

  it('reads a pasted UUID and shows it in the case and form picked', async () => {
    const panel = mountPart(ToolUuid, { copyText })
    await typeInto(panel, 'input[aria-label="UUID"]', `urn:uuid:${EXAMPLE_V5}`)
    expect(badge(panel)).toBe('v5 · RFC 4122')
    await pick(panel, 'Upper')
    await pick(panel, '32-hex')
    expect(shown(panel)).toBe(EXAMPLE_V5.replaceAll('-', '').toUpperCase())
    await pick(panel, '{ }')
    expect(shown(panel)).toBe(`{${EXAMPLE_V5.toUpperCase()}}`)
    expect(TOOL_OUTPUT_OFFER.value?.read()).toBe(`{${EXAMPLE_V5.toUpperCase()}}`)
    expect(TOOL_OUTPUT_OFFER.value?.language()).toBe('plaintext')
  })

  it('shows a dash and nothing to copy for text that is no UUID', async () => {
    const panel = mountPart(ToolUuid, { copyText })
    await typeInto(panel, 'input[aria-label="UUID"]', 'nope')
    expect(shown(panel)).toBe('—')
    expect(panel.root.querySelector('.tu-badge')).toBeNull()
    expect(panel.root.querySelector('.tu-copy')).toBeNull()
  })

  it('copies the UUID as shown', async () => {
    const panel = mountPart(ToolUuid, { copyText })
    await typeInto(panel, 'input[aria-label="UUID"]', EXAMPLE_V5)
    await pick(panel, 'URN')
    await press(panel, 'Copy')
    expect(clipboard.copied).toEqual([`urn:uuid:${EXAMPLE_V5}`])
    expect(isTicked(buttonNamed(panel, 'Copy'))).toBe(true)
  })
})
