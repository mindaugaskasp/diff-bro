// The four lists a saved diff can be in, each arranged on its own. A drag is
// confined to the list it started in, so a plain diff can never be dropped
// above a starred one: the rule is the structure, not a guard.
export const DIFF_GROUPS = [
  'favoritesOwn',
  'ownActive',
  'importedFavorites',
  'importedOthers'
] as const
