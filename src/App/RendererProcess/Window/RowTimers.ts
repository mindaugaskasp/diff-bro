// The two waits the chrome runs: one restarts the other's count, never its own.
export class RowTimers {
  private movedRow: ReturnType<typeof setTimeout> | undefined
  private sidebarNotice: ReturnType<typeof setTimeout> | undefined

  public afterMove(wait: number, ended: () => void): void {
    clearTimeout(this.movedRow)
    this.movedRow = setTimeout(ended, wait)
  }

  public afterNotice(wait: number, ended: () => void): void {
    clearTimeout(this.sidebarNotice)
    this.sidebarNotice = setTimeout(ended, wait)
  }
}
