const MAX_PER_REMOTE = 4

// How many connections one address holds open: a few, so one machine cannot
// take every slot the listener has.
export class Admission {
  private readonly open = new Map<string, number>()

  public isAdmitted(remote: string): boolean {
    const count = this.open.get(remote) ?? 0
    if (count >= MAX_PER_REMOTE) return false
    this.open.set(remote, count + 1)
    return true
  }

  public release(remote: string): void {
    const count = (this.open.get(remote) ?? 1) - 1
    if (count > 0) this.open.set(remote, count)
    else this.open.delete(remote)
  }
}
