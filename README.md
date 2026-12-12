# tableau-data-apps-harness

A Claude Code harness that builds Tableau Data Apps from a dataset or a Tableau Public viz to remake, critiques and rebuilds them, and proposes improvements to itself each week. Spec: [docs/PRD.md](docs/PRD.md). Shared formats: [harness/contracts.md](harness/contracts.md).

## Layout

| Path | What |
|---|---|
| `.claude/commands/data-app.md` | `/data-app`: the coordinator for one build (PRD §6–7) |
| `.claude/commands/refresh.md` | `/refresh --week <YYYY-Www\|pilot>`: weekly refresh → harness PR (PRD §12) |
| `.claude/agents/` | `scout`, `builder`, `critic` (all Sonnet) |
| `.claude/skills/vizcritique-pro/` | Unattended VizCritique Pro wrapper; rubric in `vendor/vizcritique-pro/upstream/` (byte-identical to upstream) |
| `.claude/hooks/save-stats.sh` | SessionEnd hook → `stats.json`, `harness-map.json`, `logs/` |
| `tools/screenshot.ts` | View image, with Playwright fallback (PRD §7.4) |
| `harness/` | `config.yaml` thresholds, `learnings.md`, `CHANGELOG.md`, `contracts.md` |
| `inbox/` | `index.md` queue, `data/` files, `topic-check.md` prompt |
| `runs/<run-id>/` | Everything a build produces |
| `.github/workflows/` | PR checks (incl. Tue–Thu merge freeze), tag on merge, VizCritique sync, inbox topic check |

## One-time setup (Will)

1. **GitHub:** push this repo. In Settings → Actions → General, give workflows read/write permission and allow them to create PRs. Add repo secret `ANTHROPIC_API_KEY` (topic check). Create label `emergency-fix`.
2. **Tableau:** create a PAT on `tilpulsebeta` with the narrowest scope that can publish to the **Will** project.
3. **Claude Code cloud environment:** secrets `TABLEAU_PAT_NAME`, `TABLEAU_PAT_VALUE`; variables `TABLEAU_SERVER` (the site's pod URL), `TABLEAU_SITE=tilpulsebeta`, `SOCIAL_REPO=<owner/name>`. Network allow list: the tilpulsebeta pod host, `public.tableau.com`, `registry.npmjs.org`, `github.com`, plus `pypi.org` and `files.pythonhosted.org` (the Hyper API turns CSVs into the `.hyper` extracts that `publish-datasource` needs). Setup script: `npm ci && npx playwright install --with-deps chromium && pip install tableauhyperapi`.
   The site must run Tableau 2026.3+ for `scaffold-data-app` to appear.
4. **Schedule:** a cloud scheduled task, Tue/Wed/Thu 06:00 Europe/London, running `/data-app` on this repo with model Sonnet. For the pilot, run `/data-app 001` once by hand.

## Local checks

```
npm ci
npm test
node --test tests/ci/*.test.mjs
node scripts/ci/validate-config.mjs
```

## Branch protection (main)

Require checks `config`, `vizcritique-rubric`, `secrets-scan` and the commit status `harness/merge-freeze` (the status, not the job, so it clears on Friday). If protection blocks bot pushes, add secret `RELEASE_TOKEN` (changelog/tag commits) or let github-actions bypass. Optional `SYNC_PR_TOKEN` lets the VizCritique sync PR trigger checks.
