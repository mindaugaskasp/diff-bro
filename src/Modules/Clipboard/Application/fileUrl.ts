// A path is a URL segment by segment: encodeURI would leave # and ? intact, and
// both are legal in a file name.
export function fileUrl(path: string): string {
  const leading = path.startsWith('/') ? '' : '/'
  return `file://${leading}${path.split('/').map(encodeURIComponent).join('/')}`
}
