import { describe, expect, it } from 'vitest'
import { keyMenuEntries } from '../../../../src/Modules/Sharing/Renderer/keyMenuEntries'

describe('keyMenuEntries', () => {
  it('lists what a trusted key can be asked, removal last, apart and marked as danger', () => {
    const shown = keyMenuEntries().map((entry) =>
      entry.kind === 'action' ? [entry.action, entry.label, entry.isDanger === true] : entry.kind
    )
    expect(shown).toEqual([
      ['rename', 'Rename', false],
      ['email', 'Edit Email', false],
      ['copy', 'Copy Fingerprint', false],
      'separator',
      ['remove', 'Remove…', true]
    ])
  })
})
