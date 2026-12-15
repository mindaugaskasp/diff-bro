// One format of what is on the clipboard, and its bytes.
export interface Flavour {
  readonly format: string
  readonly buffer: Buffer
}
