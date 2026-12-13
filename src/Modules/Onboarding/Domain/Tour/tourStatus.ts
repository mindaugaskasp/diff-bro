export function tourStatus(
  tours: Readonly<Record<string, string>>,
  id: string
): 'done' | 'skipped' | 'never' {
  const outcome = tours[id]
  return outcome === 'done' || outcome === 'skipped' ? outcome : 'never'
}
