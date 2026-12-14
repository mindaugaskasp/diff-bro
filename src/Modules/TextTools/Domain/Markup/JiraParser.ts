import type { Block } from './Block'
import { BlockParser } from './BlockParser'
import type { Inline } from './Inline'
import { parseJiraInline } from './parseJiraInline'
import { groupOf } from '../../../../Shared/Kernel/groupOf'

const HEADING = /^h([1-6])\.\s+(.*)$/
const QUOTE_LINE = /^bq\.\s+(.*)$/
// * and #, repeated for depth. A hyphen is the strike marker, not a bullet.
const BULLETED_LINE = /^([*#]+)\s+(.*)$/
// ||head|| opens a table and |cell| continues it; a body row alone is a table too.
const TABLE_HEAD = /^\s*\|\|.*\|\|\s*$/
const TABLE_ROW = /^\s*\|.*\|\s*$/
const CODE_OPEN = /^\{code(?::[^}]*)?\}$/
// Opened and closed on one line, which is how a single command is usually pasted.
const CODE_ONE_LINE = /^\{code(?::[^}]*)?\}([\s\S]*)\{code\}$/
const QUOTE_OPEN = /^\{quote\}$/

const isFenceOpen = (trimmed: string): boolean =>
  CODE_OPEN.test(trimmed) || QUOTE_OPEN.test(trimmed) || CODE_ONE_LINE.test(trimmed)

const isSpecial = (line: string): boolean =>
  HEADING.test(line) || QUOTE_LINE.test(line) || BULLETED_LINE.test(line) || TABLE_ROW.test(line)

const isParagraphEnd = (line: string): boolean =>
  line.trim() === '' || isSpecial(line) || isFenceOpen(line.trim())

const isNumbered = (marker = ''): boolean => marker.endsWith('#')

function cellsOf(line: string, separator: string): Inline[][] {
  const trimmed = line.trim()
  // A table line opens and closes on its separator: the patterns that took it say so.
  const body = trimmed.slice(separator.length, -separator.length)
  return body.split(separator).map((cell) => parseJiraInline(cell.trim()))
}

// Jira and Confluence wiki markup. Best effort: what it cannot read lands as text.
export class JiraParser extends BlockParser {
  protected takeBlock(): Block | null {
    const trimmed = this.line.trim()
    if (trimmed === '') {
      this.skipLine()
      return null
    }
    return isFenceOpen(trimmed) ? this.takeFence() : this.takeLineBlock()
  }

  private takeLineBlock(): Block {
    const line = this.line
    const heading = HEADING.exec(line)
    if (heading) return this.takeHeading(heading)
    if (QUOTE_LINE.test(line)) return this.takeQuoteLines()
    if (BULLETED_LINE.test(line)) return this.takeList()
    return TABLE_ROW.test(line) ? this.takeTable() : this.takeParagraph()
  }

  private takeFence(): Block {
    const opener = this.takeLine().trim()
    const oneLine = CODE_ONE_LINE.exec(opener)
    if (oneLine) return { type: 'code', code: groupOf(oneLine, 1) }
    if (CODE_OPEN.test(opener)) return { type: 'code', code: this.takeFenceBody('{code}', true) }
    return { type: 'quote', children: new JiraParser(this.takeFenceBody('{quote}', false)).parse() }
  }

  // A code block ends wherever its closer appears: the last line of a body
  // commonly carries it.
  private takeFenceBody(closer: string, canCloseMidLine: boolean): string {
    const body: string[] = []
    while (this.hasLine() && this.line.trim() !== closer) {
      const close = canCloseMidLine ? this.line.indexOf(closer) : -1
      if (close > 0) body.push(this.line.slice(0, close))
      if (close !== -1) break
      body.push(this.takeLine())
    }
    this.skipLine()
    return body.join('\n')
  }

  private takeHeading(heading: RegExpExecArray): Block {
    this.skipLine()
    return {
      type: 'heading',
      level: Number(groupOf(heading, 1)),
      inlines: parseJiraInline(groupOf(heading, 2))
    }
  }

  private takeQuoteLines(): Block {
    const quoted = this.takeMatches(QUOTE_LINE).map((match) => groupOf(match, 1))
    return { type: 'quote', children: new JiraParser(quoted.join('\n')).parse() }
  }

  private takeList(): Block {
    const isOrdered = isNumbered(BULLETED_LINE.exec(this.line)?.[1])
    const items = this.takeMatches(
      BULLETED_LINE,
      (match) => isNumbered(match[1]) === isOrdered
    ).map(([, marker = '', body = '']) => ({
      depth: marker.length,
      inlines: parseJiraInline(body)
    }))
    return { type: 'list', isOrdered, items }
  }

  private takeTable(): Block {
    const head = TABLE_HEAD.test(this.line) ? cellsOf(this.takeLine(), '||') : []
    const rows = this.takeMatches(TABLE_ROW, ([row]) => !TABLE_HEAD.test(row)).map(([row]) =>
      cellsOf(row, '|')
    )
    return { type: 'table', align: [], head, rows }
  }

  private takeParagraph(): Block {
    const lines: Inline[][] = []
    while (this.hasLine() && !isParagraphEnd(this.line))
      lines.push(parseJiraInline(this.takeLine()))
    return { type: 'paragraph', lines }
  }
}
