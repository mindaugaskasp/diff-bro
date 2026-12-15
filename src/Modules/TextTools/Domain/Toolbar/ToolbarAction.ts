// A formatting-toolbar button. The label is translatable; the syntax example
// never is: vue-i18n would read [text|url] as a plural and {code} as interpolation.
export interface ToolbarAction {
  readonly id: string
  readonly labelKey: string
  readonly syntax: string
  readonly icon?: string
  // A short face in place of an icon, such as H1.
  readonly text?: string
}
