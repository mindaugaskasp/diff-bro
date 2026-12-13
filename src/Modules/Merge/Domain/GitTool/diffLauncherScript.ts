import { shQuote } from '../../../../Shared/Kernel/shQuote'
import { LAUNCHER_MARK } from './launcherMark'
import { LEFTOVER_PREFIX } from './leftoverPrefix'

// What git runs for a diff. The copies are named after the path in the
// repository, so the comparison is labelled as the reader expects.
export function diffLauncherScript(executable: string, entry: string | null = null): string {
  const app = entry === null ? shQuote(executable) : `${shQuote(executable)} ${shQuote(entry)}`
  return `#!/bin/sh
${LAUNCHER_MARK}
name=\${3##*/}
[ -n "$name" ] || name=file
dir=$(mktemp -d "\${TMPDIR:-/tmp}/${LEFTOVER_PREFIX}XXXXXX") || exit 1
mkdir -p "$dir/before" "$dir/after" || exit 1
cp -- "$1" "$dir/before/$name" 2>/dev/null
cp -- "$2" "$dir/after/$name" 2>/dev/null
exec ${app} difftool "$dir/before/$name" "$dir/after/$name"
`
}
