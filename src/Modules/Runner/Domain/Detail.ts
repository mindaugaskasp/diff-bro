// A message as its catalogue key and what fills it: no locale is frozen here.
export interface Detail {
  readonly key: string
  readonly params?: Readonly<Record<string, unknown>>
}
