const LEADING_DRIVE = /^\/([A-Za-z]:)/

function localPathname(uri: string): string | null {
  const { pathname, hostname } = new URL(uri)
  // Any host but this machine is a remote URL, not a file.
  return hostname === '' || hostname === 'localhost' ? decodeURIComponent(pathname) : null
}

// Null for anything that is not a file on this machine. A file URL's path is
// always absolute, so what comes back is too.
export function fileUrlToPath(uri: string): string | null {
  const trimmed = uri.trim()
  if (!trimmed.toLowerCase().startsWith('file://')) return null
  try {
    // file:///C:/x parses to "/C:/x", which cannot be opened: the drive letter leads.
    return localPathname(trimmed)?.replace(LEADING_DRIVE, '$1') ?? null
  } catch {
    return null
  }
}
