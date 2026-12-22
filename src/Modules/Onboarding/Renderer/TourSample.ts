export interface TourSample {
  readonly tabId: string
  readonly files: readonly { readonly name: string; readonly content: string }[]
}
