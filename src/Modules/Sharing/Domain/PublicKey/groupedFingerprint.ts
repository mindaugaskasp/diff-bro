const GROUP = 4

// A fingerprint as it is read aloud and compared by eye: groups of four.
export function groupedFingerprint(fingerprint: string): string {
  const groups: string[] = []
  for (let start = 0; start < fingerprint.length; start += GROUP)
    groups.push(fingerprint.slice(start, start + GROUP))
  return groups.join(' ')
}
