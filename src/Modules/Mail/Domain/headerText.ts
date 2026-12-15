const DEFAULT_MAX = 200
// oxlint-disable-next-line no-control-regex -- control characters are what this collapses
const CONTROLS = /[\u0000-\u001f\u007f]+/g
const DECEPTIVE = /[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g

// One header-safe line. Control characters are what turn a subject into an
// extra header, so each run of them becomes a space.
export function headerText(raw: string, max = DEFAULT_MAX): string {
  return raw.replaceAll(CONTROLS, ' ').replaceAll(DECEPTIVE, '').trim().slice(0, max)
}
