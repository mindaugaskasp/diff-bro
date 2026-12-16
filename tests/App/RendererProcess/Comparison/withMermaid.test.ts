import { describe, expect, it, vi } from 'vitest'

const mermaid = vi.hoisted(() => {
  const state: {
    config: Record<string, unknown>
    seen: unknown[]
    release: () => void
    fault: Error | null
  } = { config: {}, seen: [], release: () => undefined, fault: null }
  return {
    state,
    module: {
      default: {
        initialize: (config: Record<string, unknown>): void => {
          state.config = config
        },
        render: async (): Promise<{ svg: string }> => {
          await new Promise<void>((resolve) => {
            state.release = resolve
          })
          state.seen.push(state.config['theme'])
          if (state.fault) throw state.fault
          return { svg: '<svg></svg>' }
        },
        mermaidAPI: {
          ['getDiagramFromText']: async (): Promise<never> =>
            Promise.reject(new Error('not a diagram'))
        }
      }
    }
  }
})

vi.mock('mermaid', () => mermaid.module)

const { renderMermaid } =
  await import('../../../../src/App/RendererProcess/Comparison/renderMermaid')
const { diagramModel } = await import('../../../../src/App/RendererProcess/Comparison/diagramModel')

describe('Mermaid shared between a drawing and a reading', () => {
  it('keeps the drawing’s theme while a reading waits its turn', async () => {
    const drawn = renderMermaid('pie', 'dark')
    await vi.waitFor(() => {
      expect(mermaid.state.config['theme']).toBe('dark')
    })
    const read = diagramModel('pie')
    await new Promise((resolve) => {
      setTimeout(resolve, 0)
    })
    mermaid.state.release()
    await drawn
    expect(mermaid.state.seen).toEqual(['dark'])
    expect(await read).toEqual({ error: 'not a diagram' })
  })

  it('lets the next task run after one that failed', async () => {
    mermaid.state.fault = new Error('Parse error')
    const failing = renderMermaid('pie', 'light')
    await vi.waitFor(() => {
      expect(mermaid.state.config['theme']).toBe('default')
    })
    const read = diagramModel('pie')
    mermaid.state.release()
    await expect(failing).rejects.toThrow('Parse error')
    expect(await read).toEqual({ error: 'not a diagram' })
  })
})
