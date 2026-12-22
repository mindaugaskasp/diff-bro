import { describe, expect, it } from 'vitest'
import { nextTick, ref, shallowRef } from 'vue'
import {
  type DiagramSteps,
  useDiagramSteps
} from '../../../../../src/Modules/Comparison/Renderer/Diagram/useDiagramSteps'
import type { ChangeStepRequest } from '../../../../../src/Shared/Ports/ChangeStepRequest'
import type { GraphDiff } from '../../../../../src/Modules/Comparison/Domain/Diagram/GraphDiff'

const DIFF: GraphDiff = {
  nodes: [
    { id: 'a', label: 'Start', status: 'same' },
    { id: 'b', label: 'Old', status: 'removed' },
    { id: 'c', label: 'New', status: 'added' }
  ],
  edges: [{ start: 'a', end: 'c', label: '', status: 'added' }]
}

const SVG_NS = 'http://www.w3.org/2000/svg'
const STAGE_BOX = { left: 0, top: 0, right: 400, bottom: 300 }

function partOf(tag: string, names: Readonly<Record<string, string>>): SVGElement {
  const part = document.createElementNS(SVG_NS, tag)
  for (const [name, held] of Object.entries(names)) part.setAttribute(name, held)
  return part
}

function placedAt<TElement extends Element>(element: TElement, box: typeof STAGE_BOX): TElement {
  const rect = new DOMRect(box.left, box.top, box.right - box.left, box.bottom - box.top)
  Object.defineProperty(element, 'getBoundingClientRect', { value: (): DOMRect => rect })
  return element
}

function drawnStage(): HTMLElement {
  const stage = placedAt(document.createElement('div'), STAGE_BOX)
  stage.append(
    partOf('g', { class: 'node', id: 'm1-flowchart-a-0' }),
    placedAt(partOf('g', { class: 'node', id: 'm1-flowchart-b-1' }), {
      left: 20,
      top: 20,
      right: 80,
      bottom: 60
    }),
    placedAt(partOf('g', { class: 'node', id: 'm1-flowchart-c-2' }), {
      left: 500,
      top: 400,
      right: 560,
      bottom: 440
    }),
    partOf('path', { 'data-edge': 'true', 'data-id': 'L_a_c_0' })
  )
  return stage
}

interface Stepping {
  readonly steps: DiagramSteps
  readonly stage: ReturnType<typeof ref<HTMLElement | null>>
  readonly drawn: ReturnType<typeof shallowRef<GraphDiff | null>>
  readonly asked: ReturnType<typeof ref<ChangeStepRequest | null>>
  readonly offset: () => [number, number]
}

function stepping(stageElement: HTMLElement | null = drawnStage()): Stepping {
  const stage = ref<HTMLElement | null>(stageElement)
  const drawn = shallowRef<GraphDiff | null>(DIFF)
  const asked = ref<ChangeStepRequest | null>(null)
  const pan = { offsetX: ref(0), offsetY: ref(0) }
  const steps = useDiagramSteps({
    stage,
    drawn: () => drawn.value,
    stepRequest: () => asked.value,
    pan
  })
  return { steps, stage, drawn, asked, offset: () => [pan.offsetX.value, pan.offsetY.value] }
}

const ringedIds = (stage: HTMLElement | null | undefined): string[] =>
  [...(stage?.querySelectorAll('.dg-current') ?? [])].map(
    (part) => part.getAttribute('data-id') ?? part.id
  )

describe('useDiagramSteps', () => {
  it('rings the first change once the picture is drawn', () => {
    const { steps, stage } = stepping()
    expect(ringedIds(stage.value)).toEqual([])
    steps.mark()
    expect([steps.count.value, steps.place.value]).toEqual([3, 1])
    expect(ringedIds(stage.value)).toEqual(['m1-flowchart-b-1'])
  })

  it('moves the ring with each step, and leaves a part in sight where it is', () => {
    const { steps, stage, offset } = stepping()
    steps.step(-1)
    expect(ringedIds(stage.value)).toEqual(['L_a_c_0'])
    steps.step(1)
    expect([ringedIds(stage.value), offset()]).toEqual([['m1-flowchart-b-1'], [0, 0]])
  })

  it('moves the drawing to centre a part that lies off the stage', () => {
    const { steps, stage, offset } = stepping()
    steps.step(1)
    expect([ringedIds(stage.value), offset()]).toEqual([['m1-flowchart-c-2'], [-330, -270]])
  })

  it('steps when a command asks', async () => {
    const { steps, asked } = stepping()
    asked.value = { delta: 1 }
    await nextTick()
    expect(steps.place.value).toBe(2)
  })

  it('rings afresh when the list of changes becomes another', async () => {
    const { steps, stage, drawn } = stepping()
    steps.mark()
    drawn.value = { nodes: DIFF.nodes.slice(2), edges: [] }
    await nextTick()
    expect([steps.count.value, ringedIds(stage.value)]).toEqual([1, ['m1-flowchart-c-2']])
    drawn.value = null
    await nextTick()
    expect([steps.count.value, ringedIds(stage.value)]).toEqual([0, []])
  })

  it('steps without a ring through a change the picture does not hold, or with no stage', () => {
    const bare = document.createElement('div')
    const unseen = stepping(bare)
    unseen.steps.step(1)
    expect([unseen.steps.place.value, unseen.offset()]).toEqual([2, [0, 0]])
    const unstaged = stepping(null)
    unstaged.steps.step(1)
    unstaged.steps.mark()
    expect([unstaged.steps.place.value, unstaged.offset()]).toEqual([2, [0, 0]])
  })
})
