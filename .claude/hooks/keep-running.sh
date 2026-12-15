#!/usr/bin/env bash
# Stop hook: stop an unattended build ending its turn before the run is finished.
# In `claude -p` the process exits when the coordinator's turn ends, killing any agent still working
# (run 2026-12-14-001 lost its Builder this way). A run is finished once run.json exists: the
# coordinator writes it in step 9, before it deletes runs/.current.
# Blocks at most MAX times per run so a stuck run can still end. Quiet when no run is in progress.

MAX=5
# Only for the unattended `claude -p` build, which sets HARNESS_UNATTENDED=1. Any other session in this
# folder (an interactive one, a second terminal) must not be held up, or use up the run's block budget.
[ "$HARNESS_UNATTENDED" = "1" ] || exit 0
root="${CLAUDE_PROJECT_DIR:-$(cd "$(dirname "$0")/../.." && pwd)}"
cd "$root" 2>/dev/null || exit 0

[ -s runs/.current ] || exit 0
# A marker older than 6 hours is left over from a dead run, not a build in progress.
[ -n "$(find runs/.current -mmin -360 2>/dev/null)" ] || exit 0
id="$(tr -d '\r\n ' < runs/.current)"
[ -n "$id" ] && [ -d "runs/$id" ] || exit 0
[ -f "runs/$id/run.json" ] && exit 0

mkdir -p "runs/$id/tmp"
counter="runs/$id/tmp/.stop-blocks"
n=$(cat "$counter" 2>/dev/null || echo 0)
[ "$n" -ge "$MAX" ] && exit 0
echo $((n + 1)) > "$counter"

printf '%s\n' '{"decision":"block","reason":"The run is not finished: runs/'"$id"'/run.json does not exist. Do not end your turn. Run every agent in the foreground and wait for it, then carry on from the last END line in phases.log through to step 9 (Finish)."}'
exit 0
