// A component escapes everything; a full URL keeps its delimiters (:/?#&=).
export function encodeUrl(text: string, isComponent = true): string {
  return isComponent ? encodeURIComponent(text) : encodeURI(text)
}
