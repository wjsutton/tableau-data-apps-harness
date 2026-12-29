# How this story is made

| To change | Open |
|---|---|
| The words, or the order of the beats | `App.svelte` |
| The title screen: name, hook, picture | `Title.svelte` |
| Which picture a beat shows, or which marks stand out | `Chart.svelte` |
| What one mark looks like | `Mark.svelte` |
| The row of items by year | `pictures/Timeline.svelte` |
| The items by value | `pictures/Values.svelte` |
| What a word like "best" means in the data | `data.js` |

After a change, build it from the harness folder: `npx tsx tools/story.ts build --run <run-id>`. `lib/` belongs to the harness: leave it alone.
