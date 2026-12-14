#!/usr/bin/env bash
# Save run stats: copy transcripts to runs/<id>/logs/ (secrets scrubbed), write stats.json and
# harness-map.json. Calls tools/stats/save-stats.ts. Always exits 0; quiet when there is no runs/.current.
#
# Two callers (harness/contracts.md):
#  - the /data-app coordinator, by hand at the end of a run, with no stdin:
#      bash .claude/hooks/save-stats.sh
#    The transcript is found from $CLAUDE_CODE_SESSION_ID, else the newest transcript in
#    ~/.claude/projects/<encoded repo path>/ (plus its subagents/ folder).
#  - the SessionEnd hook (hook JSON with transcript_path on stdin). By then runs/.current is
#    normally gone, so it exits quietly. If registered, give it a timeout, because SessionEnd
#    hooks default to a 1.5 s budget:
#      "SessionEnd": [{"hooks": [{"type": "command", "command": "bash \"$CLAUDE_PROJECT_DIR/.claude/hooks/save-stats.sh\"", "timeout": 60}]}]

root="${CLAUDE_PROJECT_DIR:-$(cd "$(dirname "$0")/../.." && pwd)}"
cd "$root" 2>/dev/null || exit 0

[ -s runs/.current ] || exit 0

# Read stdin only if something is piped in; never block on a terminal or an open, silent pipe.
input=""
if [ ! -t 0 ]; then
  if command -v timeout >/dev/null 2>&1; then
    input="$(timeout 3 cat 2>/dev/null || true)"
  else
    input="$(cat)"
  fi
fi

if [ ! -d node_modules/tsx ]; then
  echo "[save-stats] node_modules missing; run 'npm install' (stats not saved)" >&2
  exit 0
fi

printf '%s' "$input" | npx --no-install tsx tools/stats/save-stats.ts || \
  echo "[save-stats] stats script exited with an error (ignored)" >&2
exit 0
