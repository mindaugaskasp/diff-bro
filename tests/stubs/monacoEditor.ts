// Nothing under test runs an editor; this keeps the resolver from loading 2 MB of one.
type RangeBounds = [
  startLineNumber: number,
  startColumn: number,
  endLineNumber: number,
  endColumn: number
]

export class Range {
  public readonly startLineNumber: number
  public readonly startColumn: number
  public readonly endLineNumber: number
  public readonly endColumn: number

  public constructor(...[startLineNumber, startColumn, endLineNumber, endColumn]: RangeBounds) {
    this.startLineNumber = startLineNumber
    this.startColumn = startColumn
    this.endLineNumber = endLineNumber
    this.endColumn = endColumn
  }
}

const ignore = (): void => undefined
const disposable = (): { dispose: () => void } => ({ dispose: ignore })

export const editor = {
  OverviewRulerLane: { Left: 1, Center: 2, Right: 4, Full: 7 },
  EditorOption: { fontInfo: 'fontInfo' },
  EditorOptions: { fontFamily: { defaultValue: 'DEFAULT_FACE' } },
  remeasureFonts: ignore,
  create: disposable,
  createDiffEditor: disposable,
  colorizeElement: (): Promise<void> => Promise.resolve(),
  defineTheme: ignore,
  setTheme: ignore,
  addKeybindingRules: ignore
}
export const languages = { register: ignore, setMonarchTokensProvider: ignore }
const uris = {
  from: (parts: { scheme: string; authority?: string; path?: string }): string =>
    `${parts.scheme}://${parts.authority ?? ''}${parts.path ?? ''}`
}
const keyCodes = {}
const keyMods = {}
export { keyCodes as KeyCode, keyMods as KeyMod, uris as Uri }
export default { editor, languages, KeyCode: keyCodes, KeyMod: keyMods, Range, Uri: uris }
