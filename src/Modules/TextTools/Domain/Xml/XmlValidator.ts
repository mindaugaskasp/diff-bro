import { positionAt } from '../TextFormat/positionAt'
import type { Validity } from '../TextFormat/Validity'
import type { Position } from '../TextFormat/Position'

// Taken out before the scan, so tag-like text inside them is not read as markup.
const NOT_MARKUP = [
  /<!--[\s\S]*?-->/g,
  /<!\[CDATA\[[\s\S]*?\]\]>/g,
  /<\?[\s\S]*?\?>/g,
  /<!DOCTYPE[^>]*>/gi
]
const TAG = /<\/?([a-zA-Z_][\w:.-]*)[^>]*?(\/?)>/g

interface OpenTag {
  readonly name: string
  readonly place: Partial<Position>
}

function markupOf(content: string): string {
  return NOT_MARKUP.reduce((scanned, pattern) => scanned.replaceAll(pattern, ''), content)
}

// A tag-stack scan, not a parser: it answers well-formed or not, and where.
export class XmlValidator {
  private readonly open: OpenTag[] = []
  private searchFrom = 0

  public constructor(private readonly content: string) {}

  public validate(): Validity {
    const tags = [...markupOf(this.content).matchAll(TAG)]
    for (const tag of tags) {
      const mismatch = this.track(tag)
      if (mismatch) return mismatch
    }
    if (tags.length === 0) return { isValid: false, error: 'No XML elements found' }
    const unclosed = this.open.at(-1)
    if (!unclosed) return { isValid: true }
    return { isValid: false, error: `Unclosed tag <${unclosed.name}>`, ...unclosed.place }
  }

  private track(tag: RegExpExecArray): Validity | null {
    const [full, name = '', selfClose] = tag
    const place = this.locate(full)
    if (full.startsWith('</')) return this.close(name, place)
    if (selfClose === '') this.open.push({ name, place })
    return null
  }

  private close(name: string, place: Partial<Position>): Validity | null {
    const expected = this.open.pop()
    if (expected?.name === name) return null
    const hint = expected ? ` (expected </${expected.name}>)` : ''
    return { isValid: false, error: `Mismatched closing tag </${name}>${hint}`, ...place }
  }

  // Found in the original text, so the place is not one in the stripped scan.
  private locate(tag: string): Partial<Position> {
    const index = this.content.indexOf(tag, this.searchFrom)
    if (index === -1) return {}
    this.searchFrom = index + tag.length
    return positionAt(this.content, index)
  }
}
