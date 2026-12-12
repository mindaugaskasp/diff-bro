// Literal keys, never one assembled from the refusal: an assembled key cannot
// be found when it goes stale.
export const REVISION_ERROR_KEYS = {
  'not-a-repo': 'cliErrors.not-a-repo',
  'no-such-revision': 'cliErrors.no-such-revision',
  'not-in-revision': 'cliErrors.not-in-revision'
} as const
