import { afterEach, describe, expect, it, vi } from 'vitest'

interface Started {
  readonly startInLocale: (start: () => void) => void
}

async function windowStoring(settings: string | null): Promise<Started> {
  vi.resetModules()
  Reflect.set(window, 'api', {
    storeLoad: (name: string) => (name === 'settings' ? settings : null)
  })
  return import('../../../../src/App/RendererProcess/Locale/startInLocale')
}

afterEach(() => {
  Reflect.deleteProperty(window, 'api')
})

describe('starting a window in its locale', () => {
  it('starts an English one at once', async () => {
    const { startInLocale } = await windowStoring(null)
    const start = vi.fn()
    startInLocale(start)
    expect(start).toHaveBeenCalledOnce()
  })

  it('holds another back until its messages are in, so the first paint speaks it', async () => {
    const { startInLocale } = await windowStoring('{"locale":"en-XA"}')
    const { t } = await import('../../../../src/Shared/Ui/Locale/t')
    const painted: string[] = []
    startInLocale(() => painted.push(t('common.cancel')))
    expect(painted).toEqual([])
    await vi.waitFor(() => {
      expect(painted).toHaveLength(1)
    })
    expect(painted[0]).toMatch(/^\[.*\]$/u)
  })
})
