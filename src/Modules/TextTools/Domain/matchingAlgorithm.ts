export interface DigestMatch {
  readonly algorithm: string | null
  // False until something was pasted to compare.
  readonly isChecked: boolean
}

// A pasted digest arrives with spaces, a file name after it, or in the other case.
function pastedDigest(pasted: string): string {
  return pasted.trim().split(/\s+/).at(0)?.toLowerCase() ?? ''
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
