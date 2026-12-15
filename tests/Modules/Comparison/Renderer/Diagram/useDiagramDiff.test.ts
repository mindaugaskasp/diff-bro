import { describe, expect, it } from 'vitest'
import { nextTick, reactive } from 'vue'
import type { Graph } from '../../../../../src/Modules/Comparison/Domain/Diagram/Graph'
import { useDiagramDiff } from '../../../../../src/Modules/Comparison/Renderer/Diagram/useDiagramDiff'

type Model = Graph | { error: string } | null

const graphOf = (ids: readonly string[], type = 'flowchart-v2'): Graph => ({
  type,
  nodes: ids.map((id) => ({ id, label: id })),
  edges: []
})

interface Sides {
  left: { name: string; content: string } | null
  right: { name: string; content: string } | null
  ['diagramFocus']: boolean
  diffRevision: number
}

const sidesOf = (left: string, right: string): Sides =>
  reactive({
    left: { name: 'a.mmd', content: left },
    right: { name: 'b.mmd', content: right },
    diagramFocus: false,
    diffRevision: 0
  })

// Sources read as the graphs given for them.
const readerOf =
  (models: Readonly<Record<string, Model>>) =>
  async (text: unknown): Promise<Model> =>
    Promise.resolve(models[String(text)] ?? null)

async function settle(): Promise<void> {
  for (let turn = 0; turn < 8; turn += 1) await nextTick()
}

const MODELS = { old: graphOf(['A', 'B']), new: graphOf(['A', 'C'], 'stateDiagram') }

describe('two diagrams compared as a picture', () => {
  it('draws both revisions in one source, and each on its own', async () => {
    const view = useDiagramDiff(sidesOf('old', 'new'), readerOf(MODELS))
    await settle()
    expect(view.error.value).toBe('')
    expect(view.source.value).toContain('B')
    expect(view.source.value).toContain('C')
    expect(view.beforeSource.value).toContain('B')
    expect(view.beforeSource.value).not.toContain('C')
    expect(view.afterSource.value).toContain('C')
    expect(view.afterSource.value).not.toContain('B[')
  })

  it('says what differs in full, and what kind of diagram the new one is', async () => {
    const view = useDiagramDiff(sidesOf('old', 'new'), readerOf(MODELS))
    await settle()
    expect(view.full.value?.counts).toMatchObject({ added: 1, removed: 1, same: 1 })
    expect([view.type.value, view.hiddenCount.value]).toEqual(['stateDiagram', 0])
  })

  it('leaves what is far from any change out of the picture when asked to focus', async () => {
    const chain = ['A', 'B', 'C', 'D', 'E']
    const far = { old: graphOf(chain), new: graphOf([...chain, 'F']) }
    const sides = sidesOf('old', 'new')
    const view = useDiagramDiff(sides, readerOf(far))
    await settle()
    expect(view.hiddenCount.value).toBe(0)
    sides.diagramFocus = true
    await settle()
    expect(view.hiddenCount.value).toBe(5)
    expect(view.full.value?.nodes).toHaveLength(6)
  })

  it('names no kind where the diagram has none', async () => {
    const untyped = { old: graphOf(['A']), new: { nodes: [], edges: [] } }
    const view = useDiagramDiff(sidesOf('old', 'new'), readerOf(untyped))
    await settle()
    expect(view.type.value).toBe('')
  })
})

describe('two sources that make no picture', () => {
  it('says so where either has no graph to compare', async () => {
    const view = useDiagramDiff(sidesOf('old', 'pie'), readerOf(MODELS))
    await settle()
    expect(view.error.value).toBe('This diagram type can’t be compared as a picture yet.')
    expect(view.full.value).toBeNull()
  })

  it('says why in the words of whichever side did not parse, the left first', async () => {
    const broken = {
      ...MODELS,
      bad: { error: 'Parse error on line 2' },
      worse: { error: 'No type' }
    }
    const left = useDiagramDiff(sidesOf('bad', 'worse'), readerOf(broken))
    const right = useDiagramDiff(sidesOf('old', 'worse'), readerOf(broken))
    await settle()
    expect([left.error.value, right.error.value]).toEqual(['Parse error on line 2', 'No type'])
  })

  it('forgets the fault when the sources compare again', async () => {
    const sides = sidesOf('old', 'pie')
    const view = useDiagramDiff(sides, readerOf(MODELS))
    await settle()
    sides.right = { name: 'b.mmd', content: 'new' }
    await settle()
    expect([view.error.value, view.full.value === null]).toEqual(['', false])
  })

  it('compares nothing where a side is missing', async () => {
    const sides = sidesOf('old', 'new')
    sides.left = null
    const view = useDiagramDiff(sides, readerOf(MODELS))
    await settle()
    expect(view.error.value).toBe('This diagram type can’t be compared as a picture yet.')
  })
})

describe('a comparison that is overtaken', () => {
  it('does not land on the one that replaced it', async () => {
    const release: (() => void)[] = []
    const slow = async (text: unknown): Promise<Model> => {
      if (text === 'old') {
        await new Promise<void>((resolve) => {
          release.push(resolve)
        })
      }
      return readerOf({ ...MODELS, newer: graphOf(['Z']) })(text)
    }
    const sides = sidesOf('old', 'new')
    const view = useDiagramDiff(sides, slow)
    await settle()
    sides.left = { name: 'a.mmd', content: 'newer' }
    await settle()
    for (const free of release) free()
    await settle()
    expect(view.full.value?.nodes.map((node) => node.id).toSorted()).toEqual(['A', 'C', 'Z'])
  })

  it('compares again when the comparison is drawn afresh', async () => {
    let reads = 0
    const counting = async (text: unknown): Promise<Model> => {
      reads += 1
      return readerOf(MODELS)(text)
    }
    const sides = sidesOf('old', 'new')
    useDiagramDiff(sides, counting)
    await settle()
    sides.diffRevision += 1
    await settle()
    expect(reads).toBe(4)
  })
})
