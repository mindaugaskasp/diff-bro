import { describe, expect, it, vi } from 'vitest'
import { type VNode, h } from 'vue'
import type { Graph } from '../../../../../src/Modules/Comparison/Domain/Diagram/Graph'
import DiagramDiffViewer from '../../../../../src/Modules/Comparison/Renderer/Components/DiagramDiffViewer.vue'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'
import { type Desk, openDesk } from './viewerDesk'

const BEFORE: Graph = {
  type: 'flowchart',
  nodes: [
    { id: 'a', label: 'Start' },
    { id: 'b', label: 'Old' }
  ],
  edges: [{ start: 'a', end: 'b', label: '' }]
}
const AFTER: Graph = {
  type: 'flowchart',
  nodes: [
    { id: 'a', label: 'Start' },
    { id: 'c', label: 'New' }
  ],
  edges: [{ start: 'a', end: 'c', label: '' }]
}

const SVG = '<svg viewBox="0 0 320 100" width="320"><g></g></svg>'
type Model = Graph | { error: string }
type Modelling = (text: unknown) => Promise<Model | null>

const modelOf =
  (graphs: ReadonlyMap<unknown, Model>): Modelling =>
  async (text) =>
    Promise.resolve(graphs.get(text) ?? null)

function diagramDesk(model: Modelling): Desk {
  const opened = openDesk({ model, draw: async () => Promise.resolve(SVG) })
  opened.store.receive('left', { name: 'a.mmd', path: '/a.mmd', content: 'before' })
  opened.store.receive('right', { name: 'b.mmd', path: '/b.mmd', content: 'after' })
  return opened
}

const GRAPHS = new Map<unknown, Graph>([
  ['before', BEFORE],
  ['after', AFTER]
])

const drawingWithNoWidth = async (): Promise<string> => Promise.resolve('<svg><g></g></svg>')

const textOf = (element: Element): string => element.textContent.replaceAll(/\s+/g, ' ').trim()

const ORIGIN = { slots: { origin: (): VNode => h('i', { class: 'origin' }, 'from Ana') } }

describe('DiagramDiffViewer', () => {
  it('seats what the shell says of where the diff came from in its band, ahead of the band’s end', () => {
    const { desk } = diagramDesk(modelOf(GRAPHS))
    const viewer = mountComponent(DiagramDiffViewer, { desk }, ORIGIN)
    expect(viewer.find('.status-band > .origin').nextElementSibling?.className).toContain(
      'band-end'
    )
  })

  it('draws both revisions side by side, each at the width it was laid out for', async () => {
    const { desk } = diagramDesk(modelOf(GRAPHS))
    const viewer = mountComponent(DiagramDiffViewer, { desk })
    await new Promise((resolve) => {
      setTimeout(resolve, 20)
    })
    await viewer.settle()
    expect(viewer.findAll('.dg-pane .dg-ttl').map((title) => textOf(title))).toEqual([
      'before',
      'after'
    ])
    expect(viewer.find('.dg-pane svg', SVGElement).style.width).toBe('320px')
    expect(textOf(viewer.find('.dg-type'))).toBe('flowchart')
    expect(textOf(viewer.find('.status-band'))).toContain('Nodes 1 added · 0 changed · 1 removed')
    expect(viewer.root.querySelector('.dg-drift')).not.toBeNull()
  })

  it('draws one picture of both when not split, and lists the changes on asking', async () => {
    const { desk, store } = diagramDesk(modelOf(GRAPHS))
    store.setViewOption('renderSideBySide', false)
    const viewer = mountComponent(DiagramDiffViewer, { desk })
    await viewer.settle()
    expect(viewer.root.querySelector('.dg-pane')).toBeNull()
    const toggle = viewer.find('button[aria-label="Show the change list"]')
    toggle.click()
    await viewer.settle()
    expect(viewer.find('.dg-register').textContent).toContain('New')
    expect(toggle.getAttribute('aria-label')).toBe('Hide the change list')
  })

  it('says why a pair makes no picture', async () => {
    const { desk } = diagramDesk(modelOf(new Map()))
    const viewer = mountComponent(DiagramDiffViewer, { desk })
    await viewer.settle()
    expect(textOf(viewer.find('.dg-error'))).toBe(
      'This diagram type can’t be compared as a picture yet.'
    )
    expect(viewer.root.querySelector('.dg-drift')).toBeNull()
    expect(viewer.root.querySelector('button[aria-label="Show the change list"]')).toBeNull()
  })

  it('says the fault of either side that does not parse', async () => {
    const broken = { error: 'Parse error' }
    const left = mountComponent(DiagramDiffViewer, {
      desk: diagramDesk(
        modelOf(
          new Map<unknown, Model>([
            ['before', broken],
            ['after', AFTER]
          ])
        )
      ).desk
    })
    await left.settle()
    expect(textOf(left.find('.dg-error'))).toBe('Parse error')
    left.unmount()
    const right = mountComponent(DiagramDiffViewer, {
      desk: diagramDesk(
        modelOf(
          new Map<unknown, Model>([
            ['before', BEFORE],
            ['after', broken]
          ])
        )
      ).desk
    })
    await right.settle()
    expect(textOf(right.find('.dg-error'))).toBe('Parse error')
  })

  it('zooms, fits and pans the stage', async () => {
    const { desk } = diagramDesk(modelOf(GRAPHS))
    const viewer = mountComponent(DiagramDiffViewer, { desk })
    viewer.find('button[aria-label="Zoom in"]').click()
    await viewer.settle()
    expect(textOf(viewer.find('.dg-pct'))).toBe('120%')
    viewer.find('button[aria-label="Zoom out"]').click()
    viewer.find('.dg-pct').click()
    const stage = viewer.find('.dg-stage')
    stage.dispatchEvent(new MouseEvent('pointerdown', { clientX: 0, clientY: 0 }))
    stage.dispatchEvent(new MouseEvent('pointermove', { clientX: 6, clientY: 3 }))
    stage.dispatchEvent(new MouseEvent('pointerup'))
    stage.dispatchEvent(new MouseEvent('pointercancel'))
    stage.dispatchEvent(new WheelEvent('wheel', { deltaY: 10 }))
    await viewer.settle()
    expect(viewer.find('.dg-zoom').style.transform).toContain('translate(6px, 3px)')
  })

  it('leaves a drawing with no layout width at its own size', async () => {
    const opened = openDesk({ model: modelOf(GRAPHS), draw: drawingWithNoWidth })
    opened.store.receive('left', { name: 'a.mmd', path: '/a.mmd', content: 'before' })
    opened.store.receive('right', { name: 'b.mmd', path: '/b.mmd', content: 'after' })
    const viewer = mountComponent(DiagramDiffViewer, { desk: opened.desk })
    const drawn = await vi.waitFor(() => viewer.find('.dg-pane svg', SVGElement))
    await viewer.settle()
    expect(drawn.style.width).toBe('')
  })

  it('counts the unchanged nodes it folds away far from a change', async () => {
    const chain: Graph = {
      type: 'flowchart',
      nodes: ['a', 'b', 'c', 'd'].map((id) => ({ id, label: id })),
      edges: [
        { start: 'a', end: 'b', label: '' },
        { start: 'b', end: 'c', label: '' },
        { start: 'c', end: 'd', label: '' }
      ]
    }
    const grown: Graph = {
      ...chain,
      nodes: [...chain.nodes, { id: 'e', label: 'e' }],
      edges: [...chain.edges, { start: 'd', end: 'e', label: '' }]
    }
    const graphs = new Map<unknown, Model>([
      ['before', chain],
      ['after', grown]
    ])
    const viewer = mountComponent(DiagramDiffViewer, { desk: diagramDesk(modelOf(graphs)).desk })
    await viewer.settle()
    expect(viewer.find('.dg-hidden').textContent).toMatch(/unchanged hidden/)
  })

  it('rings the change stood on in the picture, and steps when a command asks', async () => {
    const drawn =
      '<svg viewBox="0 0 320 100"><g class="node" id="flowchart-a-0"></g>' +
      '<g class="node" id="flowchart-b-1"></g><g class="node" id="flowchart-c-2"></g>' +
      '<path data-edge="true" data-id="L_a_b_0"></path></svg>'
    const opened = openDesk({ model: modelOf(GRAPHS), draw: async () => Promise.resolve(drawn) })
    opened.store.receive('left', { name: 'a.mmd', path: '/a.mmd', content: 'before' })
    opened.store.receive('right', { name: 'b.mmd', path: '/b.mmd', content: 'after' })
    opened.store.setViewOption('renderSideBySide', false)
    const viewer = mountComponent(DiagramDiffViewer, { desk: opened.desk })
    const ringedIds = (): string[] =>
      [...viewer.root.querySelectorAll('.dg-current')].map((part) => part.id)
    await vi.waitFor(() => {
      expect(ringedIds()).toEqual(['flowchart-c-2'])
    })
    expect(textOf(viewer.find('.status-band .change-place'))).toBe('Change 1 of 4')
    opened.store.stepChange(1)
    await viewer.settle()
    expect(ringedIds()).toEqual(['flowchart-b-1'])
    viewer.find('button[aria-label="Previous change (Shift+F7)"]').click()
    viewer.find('button[aria-label="Previous change (Shift+F7)"]').click()
    await viewer.settle()
    expect(textOf(viewer.find('.status-band .change-place'))).toBe('Change 4 of 4')
  })
})
