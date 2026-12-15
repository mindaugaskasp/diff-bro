import type { Grant } from './Grant'
import { scopesFrom } from './scopesFrom'

export const GRANT_OFF: Grant = Object.freeze({
  isEnabled: false,
  scopes: Object.freeze(scopesFrom(null))
})
