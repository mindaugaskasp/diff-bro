import { type Ref, onBeforeUnmount, ref, watch } from 'vue'
import type { TakeButton } from '../Domain/Pane/takeButtons'
import { answerRegion } from './answerRegion'
import type { MergeEditor } from './MergeEditor'
import type { MergeStore } from './MergeStore'
import type { Panes, Side } from './Panes'
import { rememberSettled } from './rememberSettled'
import { repaintPanes } from './repaintPanes'
import { resolveTouched } from './resolveTouched'
import { revealRegion } from './revealRegion'
import { seedRegions } from './seedRegions'
import { syncScroll } from './syncScroll'
import { takeLayout } from './takeLayout'
import type { Workbench } from './Workbench'

type Containers = Record<Side, Ref<HTMLElement | null>>
type Takes = Record<'ours' | 'theirs', TakeButton[]>

export interface MergePanes {
  readonly create: () => void
  readonly reveal: (index: number) => void
  readonly take: (index: number, choice: unknown) => void
  readonly takeAll: (choice: unknown) => void
  // The take buttons are elements over the editor, so where they sit is
  // state the view draws.
  readonly takes: Ref<Takes>
}

const SIDES: readonly Side[] = ['ours', 'merged', 'theirs']

function newPanes(merge: MergeStore): Panes {
  return {
    merge,
    editors: { ours: null, merged: null, theirs: null },
    ids: { ours: [], merged: [], theirs: [] },
    spans: { ours: [], theirs: [] },
    settled: [],
    isSyncing: false
  }
}

interface Building {
  readonly panes: Panes
  readonly containers: Containers
  readonly workbench: Workbench
  readonly place: () => void
}

function openEditor(...[building, side, element]: [Building, Side, HTMLElement]): MergeEditor {
  const { panes, workbench, place } = building
  const editor = workbench.createEditor(element, panes.merge[side], side !== 'merged')
  panes.editors[side] = editor
  editor.onScroll(() => {
    syncScroll(panes, side)
    place()
  })
  return editor
}

function openIfPlaced(building: Building, side: 'ours' | 'theirs'): void {
  const element = building.containers[side].value
  if (element) openEditor(building, side, element)
}

// The reader typing is the answer where neither side got it right.
function followTyping(panes: Panes, editor: MergeEditor): void {
  editor.onChange(() => {
    const text = editor.text()
    if (text !== panes.merge.merged) panes.merge.setMerged(text)
    resolveTouched(panes, editor)
  })
}

function build(building: Building, element: HTMLElement): MergeEditor {
  openIfPlaced(building, 'ours')
  const merged = openEditor(building, 'merged', element)
  openIfPlaced(building, 'theirs')
  followTyping(building.panes, merged)
  return merged
}

function destroy({ editors, ids }: Panes): void {
  for (const side of SIDES) {
    editors[side]?.dispose()
    Object.assign(editors, { [side]: null })
    ids[side].splice(0)
  }
}

interface Watching {
  readonly panes: Panes
  readonly containers: Containers
  readonly workbench: Workbench
  readonly paint: () => void
  readonly create: () => void
}

function bind({ panes, containers, workbench, paint, create }: Watching): void {
  const { merge, editors } = panes
  watch(
    () => merge.merged,
    (text) => {
      if (editors.merged && editors.merged.text() !== text) editors.merged.setText(text)
      paint()
    }
  )
  watch([(): string => merge.ours, (): string => merge.theirs], () => {
    editors.ours?.setText(merge.ours)
    editors.theirs?.setText(merge.theirs)
  })
  watch(() => merge.at, paint)
  // The scrollbar marks are baked colours, so they do not re-tint themselves.
  watch(workbench.theme, () => {
    workbench.applyTheme()
    paint()
  })
  watch(containers.merged, (element) => {
    if (element) create()
    else destroy(panes)
  })
}

interface Painting {
  readonly place: () => void
  readonly paint: () => void
  readonly take: (index: number, choice: unknown) => void
}

function painting(panes: Panes, takes: Ref<Takes>): Painting {
  const place = (): void => {
    Object.assign(takes, {
      value: { ours: takeLayout(panes, 'ours'), theirs: takeLayout(panes, 'theirs') }
    })
  }
  const paint = (): void => {
    repaintPanes(panes)
    place()
  }
  const take = (index: number, choice: unknown): void => {
    answerRegion(panes, index, choice)
    rememberSettled(panes)
    paint()
  }
  return { place, paint, take }
}

// The three editors, their scroll sync and what marks the conflicts in them.
export function useMergePanes(
  ...[containers, merge, workbench]: [Containers, MergeStore, Workbench]
): MergePanes {
  const panes = newPanes(merge)
  const takes = ref<Takes>({ ours: [], theirs: [] })
  const { place, paint, take } = painting(panes, takes)
  const create = (): void => {
    const element = containers.merged.value
    if (panes.editors.merged || !element) return
    workbench.applyTheme()
    seedRegions(panes, build({ panes, containers, workbench, place }, element))
    paint()
  }
  bind({ panes, containers, workbench, paint, create })
  onBeforeUnmount(() => {
    destroy(panes)
  })
  const reveal = (index: number): void => {
    revealRegion(panes, index)
  }
  const takeAll = (choice: unknown): void => {
    for (const index of merge.regions.keys()) take(index, choice)
  }
  return { create, take, takes, reveal, takeAll }
}
