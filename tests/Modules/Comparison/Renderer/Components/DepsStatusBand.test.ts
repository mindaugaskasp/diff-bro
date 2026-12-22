import { describe, expect, it } from 'vitest'
import { type VNode, h } from 'vue'
import type { LockDiff } from '../../../../../src/Modules/Comparison/Domain/Lockfile/LockDiff'
import DepsStatusBand from '../../../../../src/Modules/Comparison/Renderer/Components/DepsStatusBand.vue'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'

const MOVED: LockDiff = {
  rows: [],
  stats: { added: 2, removed: 1, bumped: 3, downgraded: 0 },
  directCount: 0,
  hasDirectSplit: false,
  isIdentical: false
}

const ORIGIN = { slots: { origin: (): VNode => h('i', { class: 'origin' }, 'from Ana') } }

describe('DepsStatusBand', () => {
  it('seats what the shell says of where the diff came from in its band, ahead of the band’s end', () => {
    const band = mountComponent(DepsStatusBand, { moved: MOVED }, ORIGIN)
    expect(band.find('.status-band > .origin').nextElementSibling?.className).toContain('band-end')
  })

  it('counts what moved, saying nothing of downgrades or of what was asked for without them', () => {
    const band = mountComponent(DepsStatusBand, { moved: MOVED })
    const said = band.find('.status-band').textContent.replaceAll(/\s+/g, ' ').trim()
    expect(said).toBe('Changed 2 added · 1 removed · 3 bumped0 packages')
  })
})
