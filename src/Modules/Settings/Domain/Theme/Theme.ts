// One of the looks the app may wear, and the chip that stands for it in
// the picker.
export interface Theme {
  readonly id: string
  readonly label: string
  // Its ground is dark: the editor and the diagrams follow it.
  readonly ['dark']: boolean
  readonly swatch: {
    readonly bg: string
    readonly accent: string
    readonly add: string
    readonly del: string
  }
}
