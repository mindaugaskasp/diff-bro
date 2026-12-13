export function zoomLabel(level: number): string {
  return `${Math.round(level * 100).toString()}%`
}
