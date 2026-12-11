interface RegexGroup {
  readonly name: string
  readonly text: string | undefined
}

export interface RegexMatch {
  readonly index: number
  readonly text: string
  readonly groups: readonly RegexGroup[]
}

export interface Segment {
  readonly text: string
  readonly isMatch: boolean
}

export interface RegexWalk {
  readonly matches: readonly RegexMatch[]
  // The subject, split into matched and unmatched runs.
  readonly segments: readonly Segment[]
}

function groupsOf(match: RegExpExecArray): RegexGroup[] {
  const numbered = match
    .slice(1)
    .map((text: string | undefined, index) => ({ name: String(index + 1), text }))
  const named = Object.entries(match.groups ?? {}).map(([name, text]) => ({ name, text }))
  return [...numbered, ...named]
}

export class RegexWalkBuilder {
  private readonly matches: RegexMatch[] = []
  private readonly segments: Segment[] = []
  private cursor = 0

  public constructor(private readonly subject: string) {}

  public get matchCount(): number {
    return this.matches.length
  }

  public take(match: RegExpExecArray): void {
    const [text] = match
    if (match.index > this.cursor) {
      this.segments.push({ text: this.subject.slice(this.cursor, match.index), isMatch: false })
    }
    if (text !== '') this.segments.push({ text, isMatch: true })
    this.matches.push({ index: match.index, text, groups: groupsOf(match) })
    this.cursor = match.index + text.length
  }

  public build(): RegexWalk {
    const rest = this.subject.slice(this.cursor)
    const tail = rest === '' ? [] : [{ text: rest, isMatch: false }]
    return { matches: this.matches, segments: [...this.segments, ...tail] }
  }
}
