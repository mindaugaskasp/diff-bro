import type { Scope } from './Grant'
import { SCOPES } from './scopes'

export function isScope(name: string): name is Scope {
  return SCOPES.some((scope) => scope === name)
}
