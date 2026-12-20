# Learnings

What the harness has learned across runs, for the process that improves the harness (`/refresh`). Builds never read it: a lesson reaches them only as a reviewed change to the harness. Keep it short.

## 2026-12-20-001-marathon-mile-splits (v1.1.0 before release), 20 Dec 2026

- **Checking numbers doesn't check sentences.** The headline was false beside a correct statistic, and three critics passed it. They caught it only when told to take it literally, count the exceptions and write down the answer.
- **A false claim can start in the story brief** and be copied into the app. Every agent that writes words needs the rule, not only the last one.
- **A style skill needs a check behind it.** Given the humanizer skill alone, the builder patched the old sentences. A list of the lines that still read as AI got them rewritten.
- **Rewriting can add claims.** Anything that says something about everybody else has to be counted again after an edit.

## 2026-12-15-001-marathon-mile-splits (v1.0.0), retro 18 Dec 2026

- **Prompt rules don't stop data bugs.** "Every number true" and "safe changes in the last loop" were both in the builder's prompt; loop 3 still changed the query grain (`disaggregate: true`) and showed 24x inflated counts. Only a code check before publish would have stopped it. Led to the Data Gate (v1.1.0).
- **Local tests must match Tableau.** `local-app.ts` dropped `queryAsync` options, so the bug looked fine locally. Check any test stand-in against the real thing on the setting that matters.
- **Checks written before the code miss new numbers.** `interactions.json` checked the numbers known at design time; loop 3 added new ones with no check. Checks should come from the Facts, not from memory.
- **Screenshot reruns cost about 67 of 180 minutes**: height guessed wrong 3 times, controls guessed wrong without seeing the code.
- **Speed targets were never close** (query 4-7 s against 1 s in every loop). Open question for a future refresh: target or method.
- **Falling back to the best loop worked**, and the handover check caught one wrong claim.

### Social feedback (LinkedIn 2,014 impressions, 58 engagements, 8 saves; Instagram 277 views, 14 likes, 2 saves)

- Most comments engaged with the process rather than the app: why loop 3 broke, when an AI should stop, asking the right questions before building. The process story is worth telling in every post.
- The remake was praised for keeping the feel of the original while being more polished.
- Public targets set in the post: 1 h build, $10 of tokens. This run: 2 h 59 m, about $30.
