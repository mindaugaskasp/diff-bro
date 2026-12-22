import { type Ref, watch } from 'vue'
import { presentOf } from '../../../../Shared/Kernel/presentOf'
import type { ChangeStepRequest } from '../../../../Shared/Ports/ChangeStepRequest'
import { type ChangeWalk, useChangeWalk } from '../../../../Shared/Ui/ChangeStep/useChangeWalk'
import { type DiagramChange, diagramChanges } from '../../Domain/ChangeStep/diagramChanges'
import { revealingPan } from '../../Domain/Diagram/revealingPan'
import type { ZoomPan } from './useZoomPan'
import type { GraphDiff } from '../../Domain/Diagram/GraphDiff'

interface SteppedDiagram {
  readonly stage: Ref<HTMLElement | null>
  // What the picture holds, which is less than what differs while it is focused.
  readonly drawn: () => GraphDiff | null
  readonly stepRequest: () => ChangeStepRequest | null
  readonly pan: Pick<ZoomPan, 'offsetX' | 'offsetY'>
}

export interface DiagramSteps extends ChangeWalk<DiagramChange> {
  // A drawing is replaced whole, and the mark goes with it.
  readonly mark: () => void
}

const CURRENT = 'dg-current'
const DRAWN_PARTS = 'g.node, path[data-edge]'

const isDrawnAs = (part: Element, change: DiagramChange | null): boolean =>
  change !== null &&
  [part.id, part.getAttribute('data-id') ?? ''].some((name) => change.drawnAs.test(name))

// Stepping through a picture's changes: the one stood on is ringed, and
// the drawing is moved under the stage where it lies out of sight.
export function useDiagramSteps(stepped: SteppedDiagram): DiagramSteps {
  const { stage, pan } = stepped
  const partsOf = (): Element[] => [...(stage.value?.querySelectorAll(DRAWN_PARTS) ?? [])]
  const mark = (): void => {
    for (const part of partsOf()) {
      part.classList.toggle(CURRENT, isDrawnAs(part, walk.current.value))
    }
  }
  const reveal = (change: DiagramChange): void => {
    mark()
    const part = partsOf().find((each) => isDrawnAs(each, change))
    if (!part) return
    const stageBox = presentOf(stage.value, 'the diagram stage').getBoundingClientRect()
    const moved = revealingPan(part.getBoundingClientRect(), stageBox)
    pan.offsetX.value += moved.x
    pan.offsetY.value += moved.y
  }
  const walk = useChangeWalk({
    changes: () => diagramChanges(stepped.drawn()),
    stepRequest: stepped.stepRequest,
    reveal
  })
  watch(walk.current, mark, { flush: 'post' })
  return { ...walk, mark }
}
