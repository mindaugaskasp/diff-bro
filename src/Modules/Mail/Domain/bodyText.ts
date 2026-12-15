const DEFAULT_MAX = 2000
// Every control but the line feed.
// oxlint-disable-next-line no-control-regex -- control characters are what this collapses
const CONTROLS = /[\u0000-\u0009\u000b-\u001f\u007f]+/g

// Body text of several lines. A newline is legal here, since it is encoded into
// the query; a carriage return and the other controls are not.
export function bodyText(raw: string, max = DEFAULT_MAX): string {
  return raw.replaceAll(/\r\n?/g, '\n').replaceAll(CONTROLS, ' ').trim().slice(0, max)
}
