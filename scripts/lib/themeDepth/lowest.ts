export const lowest = <TMeasure extends { readonly ratio: number }>(
  measures: readonly TMeasure[],
  start: TMeasure
): TMeasure => measures.reduce((worst, next) => (next.ratio < worst.ratio ? next : worst), start)
