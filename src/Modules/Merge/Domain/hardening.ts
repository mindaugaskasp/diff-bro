// Carried by every invocation. A repository's own config must not be able to
// run anything: hooks point at nothing, the filesystem monitor (a command git
// would spawn) is emptied, no pager or editor is launched, and the `ext`
// transport is refused.
export const HARDENING: readonly string[] = Object.freeze([
  '--no-pager',
  '-c',
  'core.hooksPath=',
  '-c',
  'core.fsmonitor=',
  '-c',
  'core.editor=true',
  '-c',
  'protocol.ext.allow=never'
])
