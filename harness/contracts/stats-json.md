# stats.json (written by the SessionEnd hook)

```json
{
  "run_id": "...",
  "model": "sonnet",
  "model_ids": ["claude-sonnet-5-5"],
  "models": {"coordinator": ["claude-sonnet-5-5"]},
  "estimate_note": "API-equivalent cost at list prices; an estimate, not a bill",
  "totals": {"input_tokens": 0, "output_tokens": 0, "cache_read_tokens": 0, "cache_write_tokens": 0,
             "cache_write_5m_tokens": 0, "cache_write_1h_tokens": 0, "cache_hit_rate": 0.0, "est_cost_usd": 0.0, "elapsed_s": 0},
  "by_agent": [{"agent": "coordinator|researcher|detective|concept|art-director|builder|reader|checker|critic", "loop": null, "input_tokens": 0, "output_tokens": 0,
                "cache_read_tokens": 0, "cache_write_tokens": 0, "cache_write_5m_tokens": 0, "cache_write_1h_tokens": 0,
                "est_cost_usd": 0.0, "elapsed_s": 0, "restarts": 0, "most_turns": 0, "max_turns": 150}],
  "by_phase": [{"phase": "brief|data|story|design|build|perf|screenshots|critique|publish|handover", "loop": null, "elapsed_s": 0}],
  "vds_queries": {"total": 0, "by_tool": [{"tool": "screenshot|perf|local-app|data-gate|craft-check|style-check|local-shots|use-app", "loop": "01", "queries": 0}]},
  "sessions": ["<session id>"]
}
```

Cache hit rate = cache_read / (input + cache_read + cache_write). `cache_write_tokens` is its 5-minute and 1-hour writes added up: a subagent with 5-minute writes isn't getting the cache `.claude/settings.json` asks for. Subagents also have `restarts`, the times one was continued with SendMessage inside that loop (the message that starts its work in a loop doesn't count, nor does a new agent); `most_turns`, its longest job in API responses; and `max_turns`, the limit on that now (null if its file sets none). Runs before the Scout was merged into the Builder also have a `scout` agent and phase. `sessions` are the sessions counted. Phases are found from `runs/<id>/phases.log` (`<ISO time> START|END <phase> [loop]`). `perf` and `screenshots` can fall inside a `build`, so the phases can add up to more than the run.

`vds_queries` totals `vds-queries.jsonl`. `screenshot.ts`, `perf.ts`, `data-gate.ts` and every tool that opens the app on the run's own data (`local-app.ts`, `craft-check.ts`, `style-check.ts`, `local-shots.ts`, `use-app.ts`) each add one line per run that queried Tableau: `{"at": "<ISO time>", "tool", "loop": "<NN>" | "final" | null, "queries"}`. A query is one `POST .../vizql-data-service/query-datasource`, which is what each `queryAsync` sends (`screenshot.ts` lines also have `finished` and `app_hash`: Live tests); refused ones count, and so do runs that fail part-way. `null` means nothing was recorded, not 0. Queries made through the Tableau MCP (coordinator, Builder, Critic) are not in it.

## harness-map.json

Written with `stats.json`, by `tools/stats/harness-map.ts`: the agents, with their skills and servers from their frontmatter, and their totals from `stats.json`.
