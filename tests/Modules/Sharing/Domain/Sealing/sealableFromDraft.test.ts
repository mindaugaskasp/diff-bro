import { reactive } from 'vue'
import { describe, expect, it } from 'vitest'
import { sealableFromDraft } from '../../../../../src/Modules/Sharing/Domain/Sealing/sealableFromDraft'

const NOW = 1_700_000_000_000

// #87: the toolbar's draft lives in Pinia, so its snapshot is a deep reactive proxy,
// and Electron's IPC refused to clone it: "An object could not be cloned".
describe('a draft snapshot held in reactive state', () => {
  it('leaves as plain data that a channel can clone', () => {
    const snapshot = reactive({ left: 'l', right: { lines: ['r'] } })
    const sealable = sealableFromDraft({ name: 'draft', ttlHours: 1, snapshot }, NOW)
    expect(structuredClone(sealable).snapshot).toEqual({ left: 'l', right: { lines: ['r'] } })
  })
})
