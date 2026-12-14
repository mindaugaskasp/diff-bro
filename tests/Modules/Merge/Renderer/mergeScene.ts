import { type Component, type Ref, type VNode, defineComponent, h, ref } from 'vue'
import type { MergeClient } from '../../../../src/Modules/Merge/Contract/MergeClient'
import type { OpenedRow, Row } from '../../../../src/Modules/Merge/Renderer/ConflictsStore'
import type { MergeEditor } from '../../../../src/Modules/Merge/Renderer/MergeEditor'
import type { Workbench } from '../../../../src/Modules/Merge/Renderer/Workbench'
import { err } from '../../../../src/Shared/Kernel/err'
import { ok } from '../../../../src/Shared/Kernel/ok'
import { type FakeEditor, fakeEditor } from '../../../Characterisation/Merge/fakeEditor'

export const RAW =
  'head\n<<<<<<< HEAD\nreplicas: 5\n=======\nreplicas: 9\n>>>>>>> feature\nmid\n' +
  '<<<<<<< HEAD\n=======\nadded by theirs\n>>>>>>> feature\ntail\n'
const OURS = 'head\nreplicas: 5\nmid\ntail\n'
const THEIRS = 'head\nreplicas: 9\nmid\nadded by theirs\ntail\n'
export const SHOWN = { content: RAW, ours: OURS, theirs: THEIRS }

// Main, answering a window's channels from a script.
export interface Main {
  isSaved: boolean
  rows: Row[]
  taken: { isCurrent: boolean } | 'gone' | 'failed'
  opened: OpenedRow | null
  readonly asked: string[]
}

export const newMain = (): Main => ({
  isSaved: true,
  rows: [],
  taken: { isCurrent: false },
  opened: null,
  asked: []
})

type Answer<TMethod extends keyof MergeClient> = ReturnType<MergeClient[TMethod]>

export function clientOver(main: Main): MergeClient {
  const asking = (name: string): void => void main.asked.push(name)
  return {
    saveMerge: ({ text }): Answer<'saveMerge'> => {
      asking(`save ${String(text)}`)
      return Promise.resolve(main.isSaved ? ok({ path: null }) : err('write-failed'))
    },
    cancelMerge: (): Answer<'cancelMerge'> => {
      asking('cancel')
      return Promise.resolve(ok(null))
    },
    conflictRows: (): Answer<'conflictRows'> => {
      asking('rows')
      return Promise.resolve(ok(main.rows))
    },
    takeConflictSide: ({ index, side }): Answer<'takeConflictSide'> => {
      asking(`take ${String(index)} ${String(side)}`)
      const { taken } = main
      return Promise.resolve(typeof taken === 'string' ? err(taken) : ok(taken))
    },
    openConflict: ({ index }): Answer<'openConflict'> => {
      asking(`open ${String(index)}`)
      return Promise.resolve(main.opened ? ok(main.opened) : err('blocked'))
    },
    endMergeWalk: (): Answer<'endMergeWalk'> => {
      asking('endWalk')
      return Promise.resolve(ok(null))
    }
  }
}

// The fake keeps any options it is handed; the editor's own are a closed shape.
export function mergeEditorOf(fake: FakeEditor): MergeEditor {
  return {
    ...fake,
    decorate: (removed, added): string[] =>
      fake.decorate(
        removed,
        added.map(({ range, options }) => ({ range, options: { ...options } }))
      )
  }
}

// What makes the panes: fake editors, in the order they were made.
export interface Bench {
  readonly workbench: Workbench
  readonly made: FakeEditor[]
  readonly theme: Ref<string>
  readonly themeApplications: () => number
}

export function newBench(): Bench {
  const made: FakeEditor[] = []
  const theme = ref('light')
  let themed = 0
  const workbench: Workbench = {
    createEditor: (...[, text, isReadOnly]) => {
      const editor = fakeEditor(text, isReadOnly)
      made.push(editor)
      return mergeEditorOf(editor)
    },
    theme: () => theme.value,
    applyTheme: (): void => {
      themed += 1
    }
  }
  return { workbench, made, theme, themeApplications: () => themed }
}

export const row = (name: string, state: Row['state'] = 'open'): Row => ({
  name,
  dir: '',
  tally: state === 'done' ? 0 : 1,
  state
})

// What a test reads of a mounted component.
export interface View {
  readonly find: (selector: string) => HTMLElement
  readonly findAll: (selector: string) => HTMLElement[]
  readonly settle: () => Promise<void>
  readonly unmount: () => void
}

// A component that only runs a composable, so its lifecycle hooks have a home.
export function holderOf(setup: () => void): Component {
  return defineComponent({
    setup: (): (() => VNode) => {
      setup()
      return () => h('div')
    }
  })
}
