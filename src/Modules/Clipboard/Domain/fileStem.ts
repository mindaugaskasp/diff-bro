const MAX_STEM = 60

// A file name stem that reads like what it came from and cannot be a path.
export function fileStem(title: string | undefined, fallback: string): string {
  const slug = (title ?? '')
    .replace(/\.[a-z0-9]+$/i, '')
    .replaceAll(/[^\w.-]+/g, '-')
    .replaceAll(/^[-.]+|[-.]+$/g, '')
    .slice(0, MAX_STEM)
  return slug === '' ? fallback : slug
}
