import type { DiffTab } from '../Tab/DiffTab'
import type { TabSide } from '../Tab/TabSide'
import type { TabSnapshot } from '../Tab/TabSnapshot'
import type { LiveDocument } from './LiveDocument'

const lengthOf = (held: unknown): number => (typeof held === 'string' ? held.length : 0)

function sideWeight(side: TabSide | null | undefined): number {
  return side ? lengthOf(side.content) + lengthOf(side.diskContent) : 0
}

function snapshotWeight(snapshot: TabSnapshot): number {
  const sides = [snapshot.left, snapshot.right, snapshot.pasteLeftFile, snapshot.pasteRightFile]
  const pasted = lengthOf(snapshot.pasteLeft) + lengthOf(snapshot.pasteRight)
  return sides.reduce((weight, side) => weight + sideWeight(side), pasted)
}

// Roughly the characters a write of the session would seal, counted without
// packing it: the texts the tabs hold, and the document on screen.
export function sessionWeight(tabs: readonly DiffTab[], live: LiveDocument | null): number {
  const held = tabs.reduce((weight, tab) => weight + snapshotWeight(tab.snapshot), 0)
  return live ? held + snapshotWeight(live.snapshot) : held
}
