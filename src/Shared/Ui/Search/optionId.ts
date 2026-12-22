// One id per option, so a search box can name the one its keys are on.
export function optionId(rowsId: string, place: number): string {
  return `${rowsId}-option-${String(place)}`
}
