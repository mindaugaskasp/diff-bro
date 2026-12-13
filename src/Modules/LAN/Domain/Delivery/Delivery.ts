// What sending to one recipient came to.
export interface Delivery {
  readonly isOk: boolean
  readonly reason?: string | undefined
}
