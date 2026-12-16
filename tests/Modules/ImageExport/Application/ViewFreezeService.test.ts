import { describe, expect, it } from 'vitest'
import type { Page } from '../../../../src/Modules/ImageExport/Application/Ports/CapturePorts'
import { ViewFreezeService } from '../../../../src/Modules/ImageExport/Application/ViewFreezeService'

function pageLog(): { page: Page; held: string[] } {
  const held: string[] = []
  const page: Page = {
    contentSize: () => ({ width: 800, height: 600 }),
    scaleFactor: () => 1,
    shoot: async () => Promise.resolve(null),
    freeze: async () => {
      held.push('freeze')
      return Promise.resolve()
    },
    thaw: (): void => {
      held.push('thaw')
    }
  }
  return { page, held }
}

describe('holding the window still', () => {
  it('lays the still frame over the asking page and lifts it again', async () => {
    const { page, held } = pageLog()
    const still = new ViewFreezeService({ pageOf: (): Page => page })
    expect(await still.freeze('caller')).toEqual({ ok: true, value: null })
    expect(still.thaw('caller')).toEqual({ ok: true, value: null })
    expect(held).toEqual(['freeze', 'thaw'])
  })

  it('refuses a caller with no window', async () => {
    const still = new ViewFreezeService({ pageOf: (): null => null })
    expect(await still.freeze('caller')).toEqual({ ok: false, error: 'no-window' })
    expect(still.thaw('caller')).toEqual({ ok: false, error: 'no-window' })
  })
})
