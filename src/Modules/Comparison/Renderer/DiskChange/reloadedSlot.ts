import type { ComparisonStorePorts } from '../ComparisonStore/ComparisonPorts'
import type { LoadedSide } from '../ComparisonStore/ComparisonState'

export type Slot = 'left' | 'right' | 'pasteLeftFile' | 'pasteRightFile'

export interface Moved {
  readonly name: string
  // The file changed, and the app's own copy was kept.
  readonly isHeld: boolean
  // What the slot holds from now on, where it was reloaded.
  readonly next?: LoadedSide
}

async function readAgain(ports: ComparisonStorePorts, path: string): Promise<LoadedSide | null> {
  if (path === '') return null
  try {
    const file = await ports.files.read(path, true)
    return file && file.error === undefined ? file : null
  } catch {
    // Gone or unreadable now: the last state that was read stays.
    return null
  }
}

// A reformatted side is measured against what the file held then, or the
// app's own rewrite would read as someone else's edit. Where both moved
// it is said and never resolved: nobody asked for this refresh.
function heldMove(current: LoadedSide, file: LoadedSide): Moved | null {
  return file.content === current.diskContent ? null : { name: file.name, isHeld: true }
}

// What counts as changed is the format's business. A pasted side keeps
// the shape it holds a file in.
function reloadMove(
  ...[current, file, ports]: [LoadedSide, LoadedSide, ComparisonStorePorts]
): Moved | null {
  if (ports.adapters.isSameContent(file, current)) return null
  return { name: file.name, isHeld: false, next: file }
}

// One slot's file read again from disk, quietly: null where nothing
// moved.
export async function reloadedSlot(
  current: LoadedSide | null,
  ports: ComparisonStorePorts
): Promise<Moved | null> {
  if (!current) return null
  const file = await readAgain(ports, current.path ?? '')
  if (!file) return null
  return current.edited === true ? heldMove(current, file) : reloadMove(current, file, ports)
}
