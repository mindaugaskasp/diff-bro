const UNITS = ['B', 'KB', 'MB', 'GB', 'TB']
const STEP = 1024

function unitOf(bytes: number): number {
  let unit = 0
  for (let rest = bytes; rest >= STEP && unit < UNITS.length - 1; rest /= STEP) unit += 1
  return unit
}

export function fileSize(bytes: number | undefined): string {
  if (bytes === undefined || !Number.isFinite(bytes) || bytes < 0) return ''
  const unit = unitOf(bytes)
  if (unit === 0) return `${String(bytes)} B`
  return `${(bytes / STEP ** unit).toFixed(1)} ${UNITS[unit] ?? ''}`
}
