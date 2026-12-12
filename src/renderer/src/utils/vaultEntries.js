// The pure half of the saved-diff store: what a stored entry is coerced into on
// read, and the format tag a row's type icon is drawn from. No Vue, no Pinia.

const EXT_TAG = { yml: 'yaml', htm: 'html', md: 'markdown', xlsx: 'excel', txt: null, text: null }

export function diffFormatTag(payload) {
  const extOf = (f) => /\.([a-z0-9]+)$/i.exec(f?.name ?? '')?.[1]?.toLowerCase() ?? null
  const raw = extOf(payload?.left) ?? extOf(payload?.right)
  if (!raw) return null
  const tag = Object.hasOwn(EXT_TAG, raw) ? EXT_TAG[raw] : raw
  return tag || null
}

// Who a diff was sealed for, and when. LOCAL ONLY, by construction: sealEntry
// is handed { name, createdAt, expiresAt, snapshot, tags } and never the entry
// itself, so this cannot travel inside a share — which matters, because it is a
// list of who else you sent something to.
//
// Only the fingerprint is kept. Labels are resolved live from the trust store,
// so renaming a key renames it here too, and removing one leaves the record
// honest rather than stale.
export function readSharedTo(raw) {
  if (!Array.isArray(raw)) return []
  return raw
    .filter((r) => typeof r?.fp === 'string' && r.fp)
    .map((r) => ({ fp: r.fp, at: Number.isFinite(r.at) ? r.at : 0 }))
}

const isRecord = (entry) => typeof entry === 'object' && entry !== null

/**
 * `untitled` is passed in rather than translated here: utils never calls t().
 * @param {string|null} raw   the persisted store file
 * @param {string} untitled   already-translated fallback name
 */
export function readEntries(raw, untitled) {
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    const list = Array.isArray(parsed?.entries) ? parsed.entries : []
    // Coerce name/tags so a hand-edited file can't throw downstream (not in the
    // AAD, so decryption is unaffected).
    return list.filter(isRecord).map((e) => ({
      ...e,
      name: typeof e?.name === 'string' ? e.name : String(e?.name ?? untitled),
      tags: Array.isArray(e.tags) ? e.tags.filter((t) => typeof t === 'string') : [],
      sharedTo: readSharedTo(e.sharedTo)
    }))
  } catch {
    return []
  }
}
