// One side of a streamed comparison, by its lines' digests alone: about
// sixteen bytes a line where the text is hundreds.
export interface DigestSide {
  readonly high: Uint32Array
  readonly low: Uint32Array
  readonly count: number
}
