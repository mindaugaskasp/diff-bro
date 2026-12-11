// A malformed percent-escape decodes to nothing; the tool reports it as invalid.
export function decodeUrl(text: string, isComponent = true): string {
  try {
    return isComponent ? decodeURIComponent(text) : decodeURI(text)
  } catch {
    return ''
  }
}
