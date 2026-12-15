import type { Block } from './Block'

// The line cursor both dialects read through. A dialect says what one block is.
export abstract class BlockParser {
  private readonly lines: readonly string[]
  private cursor = 0

  public constructor(source: string) {
    this.lines = source.replaceAll(/\r\n?/g, '\n').split('\n')
  }

  public parse(): Block[] {
    const blocks: Block[] = []
    while (this.hasLine()) {
      const block = this.takeBlock()
      if (block) blocks.push(block)
    }
    return blocks
  }

  // Null for a line that belongs to no block, once it has been passed over.
  protected abstract takeBlock(): Block | null

  protected get line(): string {
    return this.peek(0)
  }

  protected peek(ahead: number): string {
    return this.lines[this.cursor + ahead] ?? ''
  }

  protected hasLine(): boolean {
    return this.cursor < this.lines.length
  }

  protected skipLine(): void {
    this.cursor = Math.min(this.cursor + 1, this.lines.length)
  }

  protected takeLine(): string {
    const line = this.line
    this.skipLine()
    return line
  }

  // Every consecutive line the pattern matches, for as long as a match is wanted.
  protected takeMatches(
    pattern: RegExp,
    isWanted: (match: RegExpExecArray) => boolean = () => true
  ): RegExpExecArray[] {
    const matches: RegExpExecArray[] = []
    let match = pattern.exec(this.line)
    while (this.hasLine() && match && isWanted(match)) {
      matches.push(match)
      this.skipLine()
      match = pattern.exec(this.line)
    }
    return matches
  }
}
