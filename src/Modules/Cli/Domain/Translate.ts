// The catalogue, as this module asks it: named values, or a count for a plural.
export type Translate = (key: string, args?: Readonly<Record<string, unknown>> | number) => string
