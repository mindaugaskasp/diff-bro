import type { PathRules } from './Ports/PathRules'

// Bounded, oldest out first: the comparison's two paths are the newest, so
// forgetting the oldest never revokes a path still in use.
const MAX_ALLOWED_PATHS = 64

// A window is assumed compromised: only a vouched-for path reads, never one in the profile.
export class ReadGateService {
  private readonly allowed = new Set<string>()

  public constructor(private readonly paths: PathRules) {}

  public allow(path: unknown): void {
    if (typeof path !== 'string' || path === '') return
    const canonical = this.paths.canonical(path)
    // Added again, a path moves to the end of the order.
    this.allowed.delete(canonical)
    this.allowed.add(canonical)
    const [oldest] = this.allowed
    if (this.allowed.size > MAX_ALLOWED_PATHS && oldest !== undefined) this.allowed.delete(oldest)
  }

  // The one question every reader asks: a second reader clears the same bar
  // and never keeps a list of its own.
  public mayRead(path: unknown): path is string {
    if (typeof path !== 'string' || path === '') return false
    return this.allowed.has(this.paths.canonical(path)) && !this.paths.isInProfile(path)
  }
}
