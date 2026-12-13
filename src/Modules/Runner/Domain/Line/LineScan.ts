// What one line leaves behind for the next.
export interface LineScan {
  readonly text: string
  readonly indent: number
  // Begins inside a string or block comment.
  readonly isStartingInside: boolean
  // Carries code outside strings and comments.
  readonly hasCode: boolean
  readonly lastChar: string
  // Brackets still open at its end.
  readonly depth: number
  // Ends inside a string or block comment.
  readonly isOpenAtEnd: boolean
}
