const SIGNS: readonly RegExp[] = [
  /\b(public|private|protected)\s+(static\s+|final\s+|abstract\s+)*(class|interface|enum)\s+\w+/u,
  /\bimport\s+java\./u,
  /\bSystem\.out\.print/u,
  /\bpublic\s+static\s+void\s+main\s*\(/u
]

export function isJavaSource(text: string): boolean {
  return SIGNS.some((sign) => sign.test(text))
}
