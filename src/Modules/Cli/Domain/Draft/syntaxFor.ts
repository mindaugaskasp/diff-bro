const DETECT = 'auto'

function rowOf(said: string, syntaxes: readonly string[]): string {
  const row = Number(said)
  return (Number.isInteger(row) ? syntaxes[row - 1] : undefined) ?? DETECT
}

// The syntax an answer names, or auto for anything unknown. A number means the
// row a reader can see, so it is read only at the prompt that printed the rows:
// as a flag it would re-point each time the offer grew.
export function syntaxFor(answer: unknown, syntaxes: readonly string[], isNumbered = true): string {
  const said = typeof answer === 'string' ? answer.trim().toLowerCase() : ''
  if (syntaxes.includes(said)) return said
  return isNumbered && said !== '' ? rowOf(said, syntaxes) : DETECT
}
