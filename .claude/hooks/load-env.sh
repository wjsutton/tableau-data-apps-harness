# Sourced, not run: exports the Tableau settings from the repo's .env under their TABLEAU_* names.
# Same rules as tools/with-env.mjs, for Bash commands. Prints nothing and never fails the shell.
_env_file="$(dirname "${BASH_SOURCE[0]}")/../../.env"
if [ -f "$_env_file" ]; then
  while IFS='=' read -r _k _v || [ -n "$_k" ]; do
    _v="${_v%$'\r'}"
    _k="${_k#export }"
    _k="${_k#"${_k%%[![:space:]]*}"}"; _k="${_k%"${_k##*[![:space:]]}"}"
    _v="${_v#"${_v%%[![:space:]]*}"}"; _v="${_v%"${_v##*[![:space:]]}"}"
    case "$_v" in \"*\"|\'*\') _v="${_v:1:${#_v}-2}" ;; esac
    case "$_k" in
      SERVER|TABLEAU_SERVER) export TABLEAU_SERVER="$_v" ;;
      SITE_NAME|TABLEAU_SITE) export TABLEAU_SITE="$_v" ;;
      PAT_NAME|TABLEAU_PAT_NAME) export TABLEAU_PAT_NAME="$_v" ;;
      PAT_VALUE|TABLEAU_PAT_VALUE) export TABLEAU_PAT_VALUE="$_v" ;;
      CONNECTED_APP_CLIENT_ID|TABLEAU_CONNECTED_APP_CLIENT_ID) [ -n "$_v" ] && export TABLEAU_CONNECTED_APP_CLIENT_ID="$_v" ;;
      CONNECTED_APP_SECRET_ID|TABLEAU_CONNECTED_APP_SECRET_ID) [ -n "$_v" ] && export TABLEAU_CONNECTED_APP_SECRET_ID="$_v" ;;
      CONNECTED_APP_SECRET_VALUE|TABLEAU_CONNECTED_APP_SECRET_VALUE) [ -n "$_v" ] && export TABLEAU_CONNECTED_APP_SECRET_VALUE="$_v" ;;
    esac
  done < "$_env_file"
fi
unset _env_file _k _v
