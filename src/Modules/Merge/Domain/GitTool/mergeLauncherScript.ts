import { shQuote } from '../../../../Shared/Kernel/shQuote'
import { LAUNCHER_MARK } from './launcherMark'

// Two hours: longer than any real conflict takes, short enough that a window
// closed and forgotten does not hold a terminal for ever.
const WAIT_SECONDS = 7200

// What git runs for a merge. It differs from the diff launcher in the one way
// that matters: it waits. The app is single-instance, so a launch returns as
// soon as the running window is told; exiting there would tell git the merge
// was resolved before anyone had looked at it.
export function mergeLauncherScript(executable: string, entry: string | null = null): string {
  const app = entry === null ? shQuote(executable) : `${shQuote(executable)} ${shQuote(entry)}`
  return `#!/bin/sh
${LAUNCHER_MARK}
done_file="$3.diffbro-merge-done"
rm -f "$done_file"
${app} mergetool "$1" "$2" "$3" || exit 1
# Wait for the reader. Exiting here would tell git the merge was resolved before
# anyone had looked at it. The bound is what stops a closed window hanging the
# terminal for ever.
waited=0
while [ ! -f "$done_file" ] && [ "$waited" -lt ${String(WAIT_SECONDS)} ]; do
  sleep 1
  waited=$((waited + 1))
done
if [ ! -f "$done_file" ]; then exit 1; fi
verdict=$(cat "$done_file" 2>/dev/null)
rm -f "$done_file"
[ "$verdict" = "written" ] || exit 1
exit 0
`
}
