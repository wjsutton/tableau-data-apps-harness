#!/usr/bin/env bash
# SessionStart hook: make the repo's .env available to every Bash command in the session.
# Writes only a pointer to load-env.sh, so the PAT is never copied out of .env. No .env (cloud): does nothing.
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
if [ -n "${CLAUDE_ENV_FILE:-}" ] && [ -f "$root/.env" ]; then
  echo ". \"$root/.claude/hooks/load-env.sh\"" >> "$CLAUDE_ENV_FILE"
fi
exit 0
