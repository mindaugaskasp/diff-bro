export interface ReturnShape {
  readonly isBoolean: boolean
  readonly isNothing: boolean
  readonly isPromise: boolean
  readonly isResult: boolean
}

export const UNKNOWN_SHAPE: ReturnShape = {
  isBoolean: false,
  isNothing: false,
  isPromise: false,
  isResult: false
}
