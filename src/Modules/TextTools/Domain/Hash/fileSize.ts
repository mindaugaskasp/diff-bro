const LARGER_UNITS = ['MB', 'GB', 'TB']
const STEP = 1024

function scaledFromKilobytes(kilobytes: number): string {
  let size = kilobytes
  let unit = 'KB'
  for (const larger of LARGER_UNITS) {
    if (size < STEP) break
    size /= STEP
    unit = larger
  }
  return `${size.toFixed(1)} ${unit}`
}

export function fileSize(bytes: number | undefined): string {
  if (bytes === undefined || !Number.isFinite(bytes) || bytes < 0) return ''
  return bytes < STEP ? `${String(bytes)} B` : scaledFromKilobytes(bytes / STEP)
}
