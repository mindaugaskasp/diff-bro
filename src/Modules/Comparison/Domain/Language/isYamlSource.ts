const DOCUMENT_MARKER = /^---\s*$/mu
const KUBERNETES_KEY = /^\s*(apiVersion|kind|metadata|spec|containers|replicas|selector):/mu
// Braces and semicolons mean JSON, CSS or code.
const CODE_MARK = /[{};]/u
const KEY_LINE = /^[ \t]*[\w.-]+:(\s|$)/u

// A document marker, a Kubernetes key, or two keys where nothing reads as
// code.
export function isYamlSource(text: string): boolean {
  if (DOCUMENT_MARKER.test(text) || KUBERNETES_KEY.test(text)) return true
  const keys = text.split('\n').filter((line) => KEY_LINE.test(line))
  return !CODE_MARK.test(text) && keys.length >= 2
}
