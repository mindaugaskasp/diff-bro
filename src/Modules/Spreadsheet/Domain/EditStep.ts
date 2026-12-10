// One step of an alignment: both indices where the two sides match, one where
// only that side has the entry.
export interface EditStep {
  readonly left: number | null
  readonly right: number | null
}
