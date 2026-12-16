#!/usr/bin/env bash
# An e2e shard sets itself up while e2e-build bundles the app, then waits here
# for that run's bundle: the setup and the build overlap instead of queueing.
set -euo pipefail

: "${GITHUB_REPOSITORY:?}" "${GITHUB_RUN_ID:?}"
RUN="repos/$GITHUB_REPOSITORY/actions/runs/$GITHUB_RUN_ID"

for _ in $(seq 1 120); do
  if gh api "$RUN/artifacts" --jq '.artifacts[].name' | grep -qx 'e2e-build'; then
    exit 0
  fi
  build=$(gh api "$RUN/jobs" --jq '.jobs[] | select(.name == "e2e-build") | .conclusion // ""')
  case "$build" in
    failure | cancelled | timed_out) echo "e2e-build ended $build: no bundle to test" >&2; exit 1 ;;
  esac
  sleep 5
done
echo "no bundle after 10 minutes" >&2
exit 1
