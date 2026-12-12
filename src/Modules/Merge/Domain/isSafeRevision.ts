// Narrower than git's own rules on purpose: the shapes a person types, and
// nothing that could read as an option or reach a shell.
const REVISION = /^[A-Za-z0-9][A-Za-z0-9._/@{}^~-]*$/
const MAX_REVISION = 255

export function isSafeRevision(revision: unknown): revision is string {
  if (typeof revision !== 'string' || revision.length > MAX_REVISION) return false
  return REVISION.test(revision)
}
