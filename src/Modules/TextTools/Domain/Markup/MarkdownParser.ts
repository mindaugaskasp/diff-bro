import type { Align, Block } from './Block'
import { BlockParser } from './BlockParser'
import type { Inline } from './Inline'
import { parseMarkdownInline } from './parseMarkdownInline'
import { groupOf } from '../../../../Shared/Kernel/groupOf'
import type { BulletEntry } from './BulletEntry'

const HEADING = /^(#{1,6})\s+(.*)$/
const QUOTE_LINE = /^>\s?(.*)$/
const BULLET_LINE = /^(\s*)[-*+]\s+(.*)$/
const NUMBER_LINE = /^(\s*)\d+[.)]\s+(.*)$/
const FENCE = /^(```|~~~)/
const FENCE_CHARS = 3
const TABLE_ROW = /^\s*\|.*\|\s*$/
// The separator row is what makes pipes a table: a row alone is a paragraph
// that happens to hold them, as prose about a shell pipeline does.
const TABLE_RULE = /^\s*\|(?:\s*:?-{1,}:?\s*\|)+\s*$/
const TASK = /^\[([ xX])\]\s+(.*)$/
const SPACES_PER_LEVEL = 2

const isSpecial = (line: string): boolean =>
  HEADING.test(line) || QUOTE_LINE.test(line) || BULLET_LINE.test(line) || NUMBER_LINE.test(line)

const isParagraphEnd = (line: string): boolean =>
  line.trim() === '' || isSpecial(line) || FENCE.test(line.trim())

function entryOf(indent: string, body: string): BulletEntry {
  const depth = Math.floor(indent.length / SPACES_PER_LEVEL) + 1
  const task = TASK.exec(body)
  if (!task) return { depth, inlines: parseMarkdownInline(body) }
  const [, box, text = ''] = task
  return { depth, inlines: parseMarkdownInline(text), isTask: true, isChecked: box !== ' ' }
}

function cellsOf(line: string): string[] {
  return line
    .trim()
    .replaceAll(/^\||\|$/g, '')
    .split('|')
    .map((cell) => cell.trim())
}

function rowOf(line: string): Inline[][] {
  return cellsOf(line).map((cell) => parseMarkdownInline(cell))
}

function alignOf(rule: string): Align {
  const isLeft = rule.startsWith(':')
  const isRight = rule.endsWith(':')
  if (isLeft && isRight) return 'center'
  if (isRight) return 'right'
  return isLeft ? 'left' : null
}

// A useful subset of Markdown, read into the tree Jira gives. Best effort: what
// it cannot read lands as text.
export class MarkdownParser extends BlockParser {
  protected takeBlock(): Block | null {
    const trimmed = this.line.trim()
    if (trimmed === '') {
      this.skipLine()
      return null
    }
    return FENCE.test(trimmed) ? this.takeFence() : this.takeLineBlock()
  }

  private takeLineBlock(): Block {
    const line = this.line
    const heading = HEADING.exec(line)
    if (heading) return this.takeHeading(heading)
    if (QUOTE_LINE.test(line)) return this.takeQuote()
    if (TABLE_ROW.test(line) && TABLE_RULE.test(this.peek(1))) return this.takeTable()
    return this.takeListOrParagraph()
  }

  private takeListOrParagraph(): Block {
    if (NUMBER_LINE.test(this.line)) return this.takeList(NUMBER_LINE, true)
    return BULLET_LINE.test(this.line) ? this.takeList(BULLET_LINE, false) : this.takeParagraph()
  }

  private takeFence(): Block {
    const fence = this.takeLine().trim().slice(0, FENCE_CHARS)
    const body: string[] = []
    while (this.hasLine() && !this.line.trim().startsWith(fence)) body.push(this.takeLine())
    this.skipLine()
    return { type: 'code', code: body.join('\n') }
  }

  private takeHeading(heading: RegExpExecArray): Block {
    this.skipLine()
    return {
      type: 'heading',
      level: groupOf(heading, 1).length,
      inlines: parseMarkdownInline(groupOf(heading, 2))
    }
  }

  private takeQuote(): Block {
    const quoted = this.takeMatches(QUOTE_LINE).map((match) => groupOf(match, 1))
    return { type: 'quote', children: new MarkdownParser(quoted.join('\n')).parse() }
  }

  private takeList(pattern: RegExp, isOrdered: boolean): Block {
    const items = this.takeMatches(pattern).map(([, indent = '', body = '']) =>
      entryOf(indent, body)
    )
    return { type: 'list', isOrdered, items }
  }

  private takeTable(): Block {
    const head = rowOf(this.takeLine())
    const align = cellsOf(this.takeLine()).map((rule) => alignOf(rule))
    const rows = this.takeMatches(TABLE_ROW, ([row]) => !TABLE_RULE.test(row)).map(([row]) =>
      rowOf(row)
    )
    return { type: 'table', align, head, rows }
  }

  private takeParagraph(): Block {
    const lines: Inline[][] = []
    while (this.hasLine() && !isParagraphEnd(this.line)) {
      lines.push(parseMarkdownInline(this.takeLine()))
    }
    return { type: 'paragraph', lines }
  }
}
