# Environment (cloud environment secrets / variables)

Locally, `tools/with-env.mjs` reads these from a gitignored `.env` (short names `SERVER`, `SITE_NAME`, `PAT_NAME`, `PAT_VALUE`, `CONNECTED_APP_*` also work) and overrides the machine's own `TABLEAU_*` values. The `tableau` MCP and the tools that sign in use it. Bash commands never get these values. If one of the first four values below is missing from `.env`, none of it is used.

| Name | Use |
|---|---|
| `TABLEAU_SERVER` | Tableau Cloud pod URL for tilpulsebeta, e.g. `https://<pod>.online.tableau.com` |
| `TABLEAU_SITE` | `tilpulsebeta` |
| `TABLEAU_PAT_NAME` / `TABLEAU_PAT_VALUE` | PAT (secret; never written to disk or logs) |
| `TABLEAU_CONNECTED_APP_CLIENT_ID` / `_SECRET_ID` / `_SECRET_VALUE` | Connected app (direct trust) for screenshots; the value is a secret, same rules as the PAT |
| `SOCIAL_REPO` | `owner/name` of the social repo, cloned read-only into `.social/` (gitignored) |
| `ANTHROPIC_API_KEY` | Optional, local only (topic check script) |
