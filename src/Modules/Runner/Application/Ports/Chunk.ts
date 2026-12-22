export interface Chunk {
  readonly stream: 'out' | 'err'
  readonly text: string
}
