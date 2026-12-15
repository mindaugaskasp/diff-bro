export function isInRunPane(element: Element | null): boolean {
  return (element?.closest('.run-pane') ?? null) !== null
}
