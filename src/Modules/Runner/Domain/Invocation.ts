// What a program is started with: a fixed argv per language, and the code on
// stdin. The window names neither.
export interface Invocation {
  readonly args: string[]
  readonly stdin: string
}
