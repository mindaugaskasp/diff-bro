import { diffRow } from '../Domain/Library/diffRow'
import { entriesIn } from '../Domain/Library/entriesIn'
import type { Entry } from '../Domain/Library/Entry'
import type { EntryFilter } from '../Domain/Library/EntryFilter'
import { isEntryMatch } from '../Domain/Library/isEntryMatch'
import { type Sides, sidesOf } from '../Domain/Library/sidesOf'
import { snippetRow } from '../Domain/Library/snippetRow'
import { visibleDiffs } from '../Domain/Library/visibleDiffs'
import { visibleSnippets } from '../Domain/Library/visibleSnippets'
import type { Library } from './Ports/Library'

type Row = Readonly<Record<string, unknown>>

const nameOf = (entry: Entry): string => String(entry['name'])

function parsedOr(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

// What Claude may see of the library. A secret snippet, a received diff and an
// expired one are filtered out here, before any scope is asked about.
export class LibraryService {
  public constructor(private readonly library: Library) {}

  public snippetRows(filter: EntryFilter = {}): Row[] {
    return this.snippets()
      .filter((entry) => isEntryMatch(entry, filter))
      .map(snippetRow)
  }

  public diffRows(now: number, filter: EntryFilter = {}): Row[] {
    return this.diffs(now)
      .filter((entry) => isEntryMatch(entry, filter))
      .map(diffRow)
  }

  public snippet(key: Uint8Array, id: string): { name: string; content: string } | null {
    const entry = this.snippets().find((found) => found['id'] === id)
    if (!entry) return null
    const content = this.library.openedText(key, entry, this.library.snippetAad(entry))
    return content === null ? null : { name: nameOf(entry), content }
  }

  public diff(key: Uint8Array, id: string, now: number): { name: string; sides: Sides } | null {
    const entry = this.diffs(now).find((found) => found['id'] === id)
    if (!entry) return null
    const text = this.library.openedText(key, entry, this.library.diffAad(entry))
    const payload = text === null ? undefined : parsedOr(text)
    return payload === undefined ? null : { name: nameOf(entry), sides: sidesOf(payload) }
  }

  private snippets(): Entry[] {
    return visibleSnippets(entriesIn(this.library.snippetsText()))
  }

  private diffs(now: number): Entry[] {
    return visibleDiffs(entriesIn(this.library.vaultText()), now)
  }
}
