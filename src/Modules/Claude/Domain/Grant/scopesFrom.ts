import type { Grant } from './Grant'

function isOn(scopes: unknown, scope: string): boolean {
  return typeof scopes === 'object' && scopes !== null && Reflect.get(scopes, scope) === true
}

// Only a literal true turns a scope on, and a name that is not a scope is dropped.
export function scopesFrom(scopes: unknown): Grant['scopes'] {
  return {
    snippets: isOn(scopes, 'snippets'),
    diffs: isOn(scopes, 'diffs'),
    compare: isOn(scopes, 'compare'),
    proposeSnippets: isOn(scopes, 'proposeSnippets'),
    proposeDiffs: isOn(scopes, 'proposeDiffs')
  }
}
