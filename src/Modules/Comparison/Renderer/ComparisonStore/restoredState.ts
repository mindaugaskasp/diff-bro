import type { ComparisonSnapshot } from './ComparisonSnapshot'
const DEFAULTS = {
  left: null,
  right: null,
  pasteLeft: '',
  pasteRight: '',
  pasteLeftFile: null,
  pasteRightFile: null,
  pasteLeftName: '',
  pasteRightName: '',
  renderSideBySide: true,
  ignoreTrimWhitespace: false,
  mode: 'files'
}

// What a snapshot puts back, with what an older saved diff lacks filled
// in.
export function restoredState(payload: ComparisonSnapshot): Record<string, unknown> {
  const kept: Readonly<Record<string, unknown>> = { ...payload }
  return Object.fromEntries(
    Object.entries(DEFAULTS).map(([key, fallback]) => [key, kept[key] ?? fallback])
  )
}
