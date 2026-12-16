const MAPPED = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/
const IPV6_GROUPS = 8
const BLOCK_GROUPS = 4

const groupsOf = (text: string): string[] => (text === '' ? [] : text.split(':'))

function expandedGroups(address: string): string[] {
  const gap = address.indexOf('::')
  if (gap < 0) return groupsOf(address)
  const front = groupsOf(address.slice(0, gap))
  const back = groupsOf(address.slice(gap + 2))
  const zeros = Array.from(
    { length: Math.max(0, IPV6_GROUPS - front.length - back.length) },
    () => '0'
  )
  return [...front, ...zeros, ...back]
}

// One machine is handed a whole IPv6 /64, so the block is what is counted; an
// IPv4 address, mapped or not, is counted as itself.
export function remoteBlockOf(remote: string): string {
  const bare = remote.toLowerCase().replace(/%.*$/, '')
  const mapped = MAPPED.exec(bare)?.[1]
  if (mapped !== undefined) return mapped
  if (!bare.includes(':')) return bare
  const block = expandedGroups(bare).slice(0, BLOCK_GROUPS)
  return block.map((group) => Number.parseInt(group, 16).toString(16)).join(':')
}
