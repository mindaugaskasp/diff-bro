// `npm run check` stamps the tree it passed on; pre-push skips what that run already proved.
export const STAMP_PATH = 'node_modules/.cache/diffbro/check-stamp'

const DELETED = /^0+$/

// git hands pre-push one line per ref: <local ref> <local sha> <remote ref> <remote sha>.
export function pushedCommits(stdin: string): string[] {
  return stdin.split('\n').flatMap((line) => {
    const [, local, , remote, ...rest] = line.trim().split(/\s+/)
    if (local === undefined || remote === undefined || rest.length > 0) return []
    return DELETED.test(local) ? [] : [local]
  })
}

export function isStampCovering(stamp: string | null, pushedTrees: readonly string[]): boolean {
  return stamp !== null && pushedTrees.length > 0 && pushedTrees.every((tree) => tree === stamp)
}
