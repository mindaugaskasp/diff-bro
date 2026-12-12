// Paths as the gate compares them: one spelling a file, and whether it lies
// in the profile folder, where the keys and the stores are.
export interface PathRules {
  readonly canonical: (path: string) => string
  readonly isInProfile: (path: string) => boolean
  readonly nameOf: (path: string) => string
}
