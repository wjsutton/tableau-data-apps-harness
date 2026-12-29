# Tableau Data App harness

An unattended harness that builds, critiques and rebuilds Tableau Data Apps from an inbox item.

## Language

**Run**:
One build of one inbox item, from intake to handover. A **Run** starts with no knowledge carried over from earlier **Runs** on the same data.
_Avoid_: Build (for the whole thing), job

**Loop**:
One round of build, publish, time, test, fix and critique within a **Run**. The critique is of the builder's final version, after it has fixed what the tests found.
_Avoid_: Iteration, round

**Concept**:
One sketched answer to "what picture is this story, and how does it change?", drawn on the real data before any app code. Several compete; the Art Director picks one.
_Avoid_: Design (that is the style guide), mock-up

**Direction**:
The Art Director's choice of **Concept**, as `direction.md`: its beats, its look, and its **Tens**.

**Component**:
One way to guide the reader or enrich the story: annotation, small multiples, scroll story, stepper, exploration, transition, imagery, film and sound, maps and 3D, interactive map. Each has a `viz-*` skill.
_Avoid_: Widget, module

**Style rule**:
A general rule of layout, type, colour, words or motion that code can measure on a beat (`harness/style-rules.yaml`). A piece may break one with a stated reason.

**Stumble**:
A place where the Reader misreads, or can't tell. Fixed before the Critics look.

**Ten**:
What a 10 is for this piece in one critique domain, as something a reader could check. Fixed for the whole **Run**.

**Form**:
How the app is laid out: scroll story, stepper, one page, or dashboard (full screen, linked panels, for a reader who comes back). Settled before the concepts.

**Beat**:
One step of a scroll story: one heading, one thing the picture does.

**Panel**:
A **Loop**'s blind critics. Each scores without seeing an earlier critique; the **Loop**'s score is their medians.

**Local loop**:
A **Loop** critiqued from pictures taken on this computer, and never published.

**Fact**:
A number or claim about a **Run**'s dataset, stored with what it takes to check it again against that dataset. An **insight Fact** says something a reader would care about; a **quality Fact** describes the data itself, such as row counts, duplicates and nulls. Every number an app states is a **Fact**.
_Avoid_: Finding, checked finding, ground truth

**Gate**:
A check in code that a **Loop**'s app must pass on this computer before it may be published. A failure goes straight back to the builder to fix.
_Avoid_: Validator, guardrail (for this specific check)

**Data Gate**:
The **Gate** that checks the app's queries against the dataset and its **quality Facts**.

**Accessibility Gate**:
The **Gate** that checks the app against WCAG 2.2 AA.
_Avoid_: a11y check, WCAG validator

**Data card**:
A short file that says what a data file holds: its source, what one row is, which rows are totals of others, which years are forecasts, and which numbers may be added up. Code drafts it, the Story Detective completes it, and the **Data Gate** uses it.
_Avoid_: Metadata, schema, data dictionary

**Audience summary**:
One line saying who an app is for and what they want to know, written by the Story Detective and given to the critic.
_Avoid_: Persona
