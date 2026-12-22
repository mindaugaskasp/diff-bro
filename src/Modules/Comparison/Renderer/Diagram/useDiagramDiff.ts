import { type Ref, type ShallowRef, ref, shallowRef, watch } from 'vue'
import { t } from '../../../../Shared/Ui/Locale/t'
import { diffDiagrams } from '../../Domain/Diagram/diffDiagrams'
import { focusDiff } from '../../Domain/Diagram/focusDiff'
import type { Graph } from '../../Domain/Diagram/Graph'
import { unionSource } from '../../Domain/Diagram/unionSource'
import type { ComparisonStore } from '../ComparisonStore/ComparisonStore'
import type { DiagramDesk } from './DiagramDesk'
import type { DiagramDiff } from '../../Domain/Diagram/DiagramDiff'
import type { GraphDiff } from '../../Domain/Diagram/GraphDiff'
import type { GraphStatus } from '../../Domain/Diagram/GraphStatus'

export interface DiagramDiffView {
  // One source that draws both revisions, and each revision on its own.
  readonly source: Ref<string>
  readonly beforeSource: Ref<string>
  readonly afterSource: Ref<string>
  readonly error: Ref<string>
  // Everything that differs, whatever part of it is drawn.
  readonly full: ShallowRef<DiagramDiff | null>
  // The part of it the picture holds.
  readonly drawn: ShallowRef<GraphDiff | null>
  readonly hiddenCount: Ref<number>
  readonly type: Ref<string>
}

type Compared = Pick<ComparisonStore, 'left' | 'right' | 'diagramFocus' | 'diffRevision'>

// Each revision on its own is still coloured by status: the left cannot
// know what arrived, the right cannot know what left.
const BEFORE: readonly GraphStatus[] = ['same', 'removed', 'changed']
const AFTER: readonly GraphStatus[] = ['same', 'added', 'changed', 'renamed']

const sideOf = (diff: GraphDiff, kept: readonly GraphStatus[]): GraphDiff => ({
  nodes: diff.nodes.filter((node) => kept.includes(node.status)),
  edges: diff.edges.filter((edge) => kept.includes(edge.status))
})

type Model = Graph | { error: string } | null

// The two graphs a picture is drawn from, or why the two models make none.
function pictureOf(before: Model, after: Model): { graphs: [Graph, Graph] } | { fault: string } {
  if (!before || !after) return { fault: t('diagramDiffViewer.notComparableAsPicture') }
  if ('error' in before) return { fault: before.error }
  if ('error' in after) return { fault: after.error }
  return { graphs: [before, after] }
}

function drawInto(view: DiagramDiffView, graphs: [Graph, Graph], isFocused: boolean): void {
  const [before, after] = graphs
  const full = diffDiagrams(before, after)
  const shown = isFocused ? focusDiff(full, 1) : { ...full, hiddenCount: 0 }
  const { source, beforeSource, afterSource, hiddenCount, type } = view
  Object.assign(view.full, { value: full })
  Object.assign(view.drawn, { value: shown })
  hiddenCount.value = shown.hiddenCount
  type.value = after.type ?? ''
  source.value = unionSource(shown)
  beforeSource.value = unionSource(sideOf(shown, BEFORE))
  afterSource.value = unionSource(sideOf(shown, AFTER))
}

const comparedPartsOf = (store: Compared): unknown[] => [
  store.left?.content,
  store.right?.content,
  store.diagramFocus,
  store.diffRevision
]

// Two diagrams compared as graphs, and the sources that draw the
// comparison. Both sides are parsed afresh whenever either changes, and
// only the newest parse may land: a slower earlier one would leave the
// picture showing one revision and the list another.
export function useDiagramDiff(store: Compared, readModel: DiagramDesk['model']): DiagramDiffView {
  const view: DiagramDiffView = {
    source: ref(''),
    beforeSource: ref(''),
    afterSource: ref(''),
    error: ref(''),
    full: shallowRef(null),
    drawn: shallowRef(null),
    hiddenCount: ref(0),
    type: ref('')
  }
  let builds = 0
  const compare = async (): Promise<void> => {
    builds += 1
    const mine = builds
    view.error.value = ''
    const before = await readModel(store.left?.content)
    const after = await readModel(store.right?.content)
    if (mine !== builds) return
    const picture = pictureOf(before, after)
    if ('fault' in picture) view.error.value = picture.fault
    else drawInto(view, picture.graphs, store.diagramFocus)
  }
  watch(() => comparedPartsOf(store), compare, { immediate: true })
  return view
}
