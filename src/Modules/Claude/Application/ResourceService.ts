import type { Asking } from './Asking'
import type { LibraryService } from './LibraryService'
import type { Differ } from './Ports/Differ'

const URI = /^diffbro:\/\/(snippet|diff)\/([^/?#]{1,100})$/

interface Offered {
  readonly uri: string
  readonly name: unknown
  readonly mimeType: string
}

export interface ResourceRead {
  // Null when there is no such resource, or it is not shared.
  readonly contents: { readonly uri: string; readonly text: string }[] | null
  readonly touched: string | null
}

const NOT_FOUND: ResourceRead = { contents: null, touched: null }

// The library as resources a client can list and read, under the same scopes
// and the same exclusions as the tools.
export class ResourceService {
  public constructor(
    private readonly library: LibraryService,
    private readonly differ: Differ
  ) {}

  public resourcesFor({ grant, now }: Asking): Offered[] {
    const snippets = grant.scopes.snippets ? this.library.snippetRows() : []
    const diffs = grant.scopes.diffs ? this.library.diffRows(now) : []
    return [
      ...snippets.map((row) => ({
        uri: `diffbro://snippet/${String(row['id'])}`,
        name: row['name'],
        mimeType: 'text/plain'
      })),
      ...diffs.map((row) => ({
        uri: `diffbro://diff/${String(row['id'])}`,
        name: row['name'],
        mimeType: 'text/x-diff'
      }))
    ]
  }

  public read(uri: string, asking: Asking): ResourceRead {
    const [, kind, id] = URI.exec(uri) ?? []
    if (kind === undefined || id === undefined) return NOT_FOUND
    const found = this.textOf(kind, decodeURIComponent(id), asking)
    return found ? { contents: [{ uri, text: found.text }], touched: found.name } : NOT_FOUND
  }

  private textOf(kind: string, id: string, asking: Asking): { name: string; text: string } | null {
    return kind === 'snippet' ? this.snippetText(id, asking) : this.diffText(id, asking)
  }

  private snippetText(id: string, { grant, key }: Asking): { name: string; text: string } | null {
    const found = grant.scopes.snippets ? this.library.snippet(key, id) : null
    return found && { name: found.name, text: found.content }
  }

  // A saved comparison reads as its unified diff.
  private diffText(id: string, { grant, key, now }: Asking): { name: string; text: string } | null {
    const found = grant.scopes.diffs ? this.library.diff(key, id, now) : null
    if (!found) return null
    const { left, right } = found.sides
    const comparison = this.differ(left.text, right.text, {
      leftLabel: left.name,
      rightLabel: right.name
    })
    return comparison && { name: found.name, text: comparison.patch }
  }
}
