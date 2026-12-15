export interface DigestMatch {
  readonly algorithm: string | null
  // False until something was pasted to compare.
  readonly isChecked: boolean
}

// A pasted digest arrives with spaces, a file name after it, or in the other case.
function pastedDigest(pasted: string): string {
  const trimmed = pasted.trim()
  const end = trimmed.search(/\s/)
  return (end === -1 ? trimmed : trimmed.slice(0, end)).toLowerCase()
}

export function matchingAlgorithm(
  expected: string,
  digests: Readonly<Record<string, string>> = {}
): DigestMatch {
  const wanted = pastedDigest(expected)
  if (wanted === '') return { algorithm: null, isChecked: false }
  const match = Object.entries(digests).find(([, digest]) => digest.toLowerCase() === wanted)
  return { algorithm: match?.[0] ?? null, isChecked: true }
}
