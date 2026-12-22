# Sourced by post-commit and post-merge. Rebuilds the local graphify graph
# behind the shell. graphify is optional: no tool or no graph, no work.
cd "$(git rev-parse --show-toplevel)" || exit 0
[ -f graphify-out/graph.json ] || exit 0
GRAPHIFY="$(command -v graphify || echo "$HOME/.local/bin/graphify")"
[ -x "$GRAPHIFY" ] || exit 0
# One update at a time; a commit made while one runs is picked up by the next.
mkdir graphify-out/.updating 2>/dev/null || exit 0
(
  "$GRAPHIFY" update . >graphify-out/update.log 2>&1
  rmdir graphify-out/.updating
) </dev/null >/dev/null 2>&1 &
exit 0
