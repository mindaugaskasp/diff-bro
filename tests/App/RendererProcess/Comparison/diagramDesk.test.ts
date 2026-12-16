import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../../../src/App/RendererProcess/Comparison/renderMermaid', () => ({
  renderMermaid: async (code: string): Promise<string> =>
    Promise.resolve(`<svg><script>alert(1)</script><text>${code}</text></svg>`)
}))

const { diagramDesk } = await import('../../../../src/App/RendererProcess/Comparison/diagramDesk')
const { useSettingsStore } =
  await import('../../../../src/App/RendererProcess/Settings/useSettingsStore')

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('the diagram desk', () => {
  it('hands over a drawing with nothing executable left in it', async () => {
    expect(await diagramDesk.draw('pie', 'light')).toBe('<svg><text>pie</text></svg>')
  })

  it('reads the app’s ground from its theme', () => {
    useSettingsStore().theme = 'dark'
    expect(diagramDesk.isDarkApp()).toBe(true)
  })
})
