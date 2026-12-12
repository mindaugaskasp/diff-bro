import { TOOL_NAME } from './toolName'

// $LOCAL and $REMOTE are the two sides; $MERGED is the path in the
// repository, passed so the copies keep the real file name.
const invocation = (script: string): string => `"${script}" "$LOCAL" "$REMOTE" "$MERGED"`

const set = (key: string, entry: string): string[] => ['config', '--global', key, entry]

// The registration, as `git config` vectors. The merge launcher waits for a
// verdict before it exits, so a clean exit means resolved and git can be told
// to believe it.
export function registerVectors(diffScript: string, mergeScript: string = diffScript): string[][] {
  return [
    set(`difftool.${TOOL_NAME}.cmd`, invocation(diffScript)),
    set(`mergetool.${TOOL_NAME}.cmd`, invocation(mergeScript)),
    set(`mergetool.${TOOL_NAME}.trustExitCode`, 'true'),
    set('diff.tool', TOOL_NAME),
    set('merge.tool', TOOL_NAME)
  ]
}
