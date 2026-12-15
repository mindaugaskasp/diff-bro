// A pattern its author typed can hang their own window, and a renderer blocked
// inside RegExp.exec cannot be interrupted. So a walk is capped and time-boxed.
export const REGEX_LIMITS = {
  maxSubject: 200_000,
  maxMatches: 5000,
  timeBudgetMs: 250
} as const
