// Each asking is its own object, so the same step twice is still two.
export interface ChangeStepRequest {
  readonly delta: 1 | -1
}
