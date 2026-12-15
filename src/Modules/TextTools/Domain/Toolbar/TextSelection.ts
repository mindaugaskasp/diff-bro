export interface SelectionRange {
  readonly text: string
  readonly start: number
  readonly end: number
}

export interface BlockPick {
  // An offset into the inserted block, and how much of it to leave selected.
  readonly offset: number
  readonly length: number
}

// A whole text and what is selected in it. Every edit answers a new one.
export class TextSelection implements SelectionRange {
  public constructor(
    public readonly text: string,
    public readonly start: number,
    public readonly end: number
  ) {}

  public get picked(): string {
    return this.text.slice(this.start, this.end)
  }

  // Grown to whole lines, so a per-line marker never starts mid-line.
  public wholeLines(): TextSelection {
    const start = this.text.lastIndexOf('\n', this.start - 1) + 1
    const lineEnd = this.text.indexOf('\n', this.end)
    return new TextSelection(this.text, start, lineEnd === -1 ? this.text.length : lineEnd)
  }

  public replaceWith(replacement: string, start: number, end: number): TextSelection {
    return new TextSelection(this.head + replacement + this.tail, start, end)
  }

  // Replaces what is selected and leaves the replacement selected.
  public rewrite(replacement: string): TextSelection {
    return this.replaceWith(replacement, this.start, this.start + replacement.length)
  }

  // Wraps inline, or unwraps when the markers are already there.
  public wrap(prefix: string, suffix: string): TextSelection {
    if (this.isWrappedIn(prefix, suffix)) {
      return this.rewrite(this.picked.slice(prefix.length, this.picked.length - suffix.length))
    }
    if (!this.isSurroundedBy(prefix, suffix)) {
      const start = this.start + prefix.length
      return this.replaceWith(prefix + this.picked + suffix, start, start + this.picked.length)
    }
    const unwrapped =
      this.head.slice(0, -prefix.length) + this.picked + this.tail.slice(suffix.length)
    return new TextSelection(unwrapped, this.start - prefix.length, this.end - prefix.length)
  }

  // A fenced block around the selection, on its own lines.
  public wrapBlock(opener: string, closer: string): TextSelection {
    const start = this.start + opener.length + 1
    return this.replaceWith(
      `${opener}\n${this.picked}\n${closer}`,
      start,
      start + this.picked.length
    )
  }

  // A block dropped in at the caret, on its own lines.
  public insertBlock(block: string, pick: BlockPick): TextSelection {
    const isAtLineStart = this.start === 0 || this.text.charAt(this.start - 1) === '\n'
    const lead = isAtLineStart ? '' : '\n'
    const start = this.start + lead.length + pick.offset
    return this.replaceWith(lead + block, start, start + pick.length)
  }

  private get head(): string {
    return this.text.slice(0, this.start)
  }

  private get tail(): string {
    return this.text.slice(this.end)
  }

  private isWrappedIn(prefix: string, suffix: string): boolean {
    const isLongEnough = this.picked.length >= prefix.length + suffix.length
    return isLongEnough && this.picked.startsWith(prefix) && this.picked.endsWith(suffix)
  }

  private isSurroundedBy(prefix: string, suffix: string): boolean {
    return this.head.endsWith(prefix) && this.tail.startsWith(suffix)
  }
}
