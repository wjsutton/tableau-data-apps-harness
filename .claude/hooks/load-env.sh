# Sourced before every Bash command, not run: exports the Tableau settings from the repo's .env under their TABLEAU_* names.
# tools/with-env.mjs reads the file. Prints nothing and never fails the shell. No .env, or one that isn't complete: changes nothing.
_root="${BASH_SOURCE[0]%/*}/../.."
if [ -f "$_root/.env" ]; then
  # A relative path to node, because MSYS_NO_PATHCONV stops Git Bash translating /c/... No stdin: that belongs to the command.
  eval "$(builtin cd "$_root" >/dev/null 2>&1 && node tools/with-env.mjs --export </dev/null 2>/dev/null)" || true
fi
unset _root
