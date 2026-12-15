// What the caller's own structure guarantees is there, such as a template ref
// read by a handler of the same template: its absence is a defect, said loudly.
export function presentOf<TFound>(found: TFound | null | undefined, what: string): TFound {
  if (found === null || found === undefined) throw new Error(`${what} is not there`)
  return found
}
