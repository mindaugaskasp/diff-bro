import { blankSnapshot } from './blankSnapshot'
import type { DiffTab } from './DiffTab'
import type { TabSnapshot } from './TabSnapshot'
import { tabTitle } from '../Name/tabTitle'

let made = 0

interface TabMarks {
  readonly ['diffSaved']?: boolean
  readonly ['transient']?: boolean
}

// A tab of a comparison, called by it, with an id of its own.
export function createTab(snapshot: TabSnapshot = blankSnapshot(), marks: TabMarks = {}): DiffTab {
  made += 1
  return {
    id: `tab-${made.toString()}`,
    title: tabTitle(snapshot),
    snapshot,
    diffSaved: marks.diffSaved ?? false,
    transient: marks.transient ?? false
  }
}
