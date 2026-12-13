// The names whose writes wait in memory: Settings edits a draft that reaches
// disk only on Save.
export class WriteHold {
  private names: ReadonlySet<string> = new Set()
  private readonly pending = new Map<string, string>()

  public hold(names: readonly string[]): void {
    this.names = new Set(names)
    this.pending.clear()
  }

  public isHeld(name: string): boolean {
    return this.names.has(name)
  }

  public keep(name: string, contents: string): void {
    this.pending.set(name, contents)
  }

  // Ends the hold, handing back the latest write to each held name.
  public takeHeld(): readonly (readonly [string, string])[] {
    const held = [...this.pending]
    this.names = new Set()
    this.pending.clear()
    return held
  }
}
