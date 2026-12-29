# How this dashboard is made

| To change | Open |
|---|---|
| What shows before the data arrives, or when there is none | `App.svelte` |
| The name, the sentence, the controls, the number tiles, the order of the panels | `Dashboard.svelte` |
| The bars, biggest first | `panels/ByName.svelte` |
| The dots by year | `panels/ByYear.svelte` |
| What a word like "total" means in the data | `data.js` |

After a change, build it from the harness folder: `npx tsx tools/story.ts build --run <run-id>`. `lib/` belongs to the harness: leave it alone.
