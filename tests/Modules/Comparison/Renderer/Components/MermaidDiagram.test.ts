import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import MermaidDiagram from '../../../../../src/Modules/Comparison/Renderer/Components/MermaidDiagram.vue'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'
import { diagramsFor } from './viewerDesk'

const SVG = '<svg width="100" height="50" viewBox="0 0 100 50"><g id="drawn"></g></svg>'

interface Asked {
  readonly code: string
  readonly mode: string
}

function drawingDesk(
  answer: (asked: Asked) => Promise<string>,
  isDarkApp = false
): {
  desk: ReturnType<typeof diagramsFor>
  asked: Asked[]
} {
  const asked: Asked[] = []
  const desk = diagramsFor({
    isDarkApp,
    draw: async (code, mode) => {
      asked.push({ code, mode })
      return answer({ code, mode })
    }
  })
  return { desk, asked }
}

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('MermaidDiagram', () => {
  it('draws a source after its wait, adopting the drawing without its size', async () => {
    const { desk, asked } = drawingDesk(async () => Promise.resolve(SVG))
    const diagram = mountComponent(MermaidDiagram, { desk, code: ' graph TD ' })
    expect(asked).toEqual([])
    await vi.advanceTimersByTimeAsync(250)
    expect(asked).toEqual([{ code: 'graph TD', mode: 'light' }])
    const drawn = diagram.find('.host svg', SVGElement)
    expect([drawn.hasAttribute('width'), drawn.hasAttribute('height')]).toEqual([false, false])
    expect(diagram.emissions('rendered')).toEqual([[]])
    expect(diagram.root.querySelector('.loading')).toBeNull()
  })

  it('drops a drawing still on its way when the source is cleared', async () => {
    const pending: ((svg: string) => void)[] = []
    const { desk } = drawingDesk(
      async () =>
        new Promise<string>((resolve) => {
          pending.push(resolve)
        })
    )
    const diagram = mountComponent(MermaidDiagram, { desk, code: 'graph TD', debounce: 0 })
    await vi.advanceTimersByTimeAsync(0)
    await diagram.setProps({ code: '' })
    await vi.advanceTimersByTimeAsync(0)
    for (const resolve of pending) resolve(SVG)
    await vi.advanceTimersByTimeAsync(0)
    expect(diagram.find('.host').children).toHaveLength(0)
    expect(diagram.emissions('rendered')).toEqual([])
    expect(diagram.root.querySelector('.loading')).toBeNull()
  })

  it('says rendering while a drawing is on its way', async () => {
    const { desk } = drawingDesk(async () => new Promise<string>(() => undefined))
    const diagram = mountComponent(MermaidDiagram, { desk, code: 'graph TD', debounce: 0 })
    await vi.advanceTimersByTimeAsync(0)
    expect(diagram.find('.loading').textContent).toBe('rendering…')
  })

  it('shows the fault of a source that does not parse', async () => {
    const { desk } = drawingDesk(async () => Promise.reject(new Error('Parse error on line 1')))
    const diagram = mountComponent(MermaidDiagram, { desk, code: 'graph ?', debounce: 0 })
    await vi.advanceTimersByTimeAsync(0)
    expect(diagram.find('.err-msg').textContent).toBe('Parse error on line 1')
    expect(diagram.find('.host').classList.contains('hidden')).toBe(true)
    expect(diagram.emissions('error')).toEqual([['Parse error on line 1']])
  })

  it('says no diagram was produced for a drawing with no svg in it', async () => {
    const { desk } = drawingDesk(async () => Promise.resolve('<p>nothing</p>'))
    const diagram = mountComponent(MermaidDiagram, { desk, code: 'graph TD', debounce: 0 })
    await vi.advanceTimersByTimeAsync(0)
    expect(diagram.find('.err-msg').textContent).toBe('No diagram was produced.')
  })

  it('clears the drawing for an empty source', async () => {
    const { desk, asked } = drawingDesk(async () => Promise.resolve(SVG))
    const diagram = mountComponent(MermaidDiagram, { desk, code: 'graph TD', debounce: 0 })
    await vi.advanceTimersByTimeAsync(0)
    await diagram.setProps({ code: '   ' })
    await vi.advanceTimersByTimeAsync(0)
    expect(asked).toHaveLength(1)
    expect(diagram.find('.host').children).toHaveLength(0)
  })

  it('lands only the newest of two drawings, whichever answers first', async () => {
    const answers: ((svg: string) => void)[] = []
    const { desk } = drawingDesk(
      async () =>
        new Promise<string>((resolve) => {
          answers.push(resolve)
        })
    )
    const diagram = mountComponent(MermaidDiagram, { desk, code: 'graph A', debounce: 0 })
    await vi.advanceTimersByTimeAsync(0)
    await diagram.setProps({ code: 'graph B' })
    await vi.advanceTimersByTimeAsync(0)
    answers[1]?.(SVG.replace('drawn', 'newest'))
    await vi.advanceTimersByTimeAsync(0)
    answers[0]?.(SVG.replace('drawn', 'stale'))
    await vi.advanceTimersByTimeAsync(0)
    expect(diagram.find('.host g', SVGElement).id).toBe('newest')
    expect(diagram.emissions('rendered')).toHaveLength(1)
  })

  it('drops the fault of a drawing a newer one overtook', async () => {
    const answers: ((fault: Error) => void)[] = []
    let calls = 0
    const { desk } = drawingDesk(async () => {
      calls += 1
      if (calls === 2) return Promise.resolve(SVG)
      return new Promise<string>((_resolve, reject) => {
        answers.push(reject)
      })
    })
    const diagram = mountComponent(MermaidDiagram, { desk, code: 'graph A', debounce: 0 })
    await vi.advanceTimersByTimeAsync(0)
    await diagram.setProps({ code: 'graph B' })
    await vi.advanceTimersByTimeAsync(0)
    answers[0]?.(new Error('late'))
    await vi.advanceTimersByTimeAsync(0)
    expect(diagram.root.querySelector('.err')).toBeNull()
  })

  it('draws on a dark app in dark, and wears paper for a ground of its own', async () => {
    const { desk, asked } = drawingDesk(async () => Promise.resolve(SVG), true)
    const diagram = mountComponent(MermaidDiagram, { desk, code: 'graph TD', debounce: 0 })
    await vi.advanceTimersByTimeAsync(0)
    expect(asked[0]?.mode).toBe('dark')
    expect(diagram.find('.host').hasAttribute('data-paper')).toBe(false)
    await diagram.setProps({ theme: 'light' })
    await vi.advanceTimersByTimeAsync(0)
    expect(diagram.find('.host').dataset['paper']).toBe('light')
    expect(diagram.emissions('paper')).toEqual([[''], ['light']])
  })

  it('stops waiting to draw once closed', () => {
    const { desk } = drawingDesk(async () => Promise.resolve(SVG))
    mountComponent(MermaidDiagram, { desk, code: 'graph TD' }).unmount()
    expect(vi.getTimerCount()).toBe(0)
  })
})
