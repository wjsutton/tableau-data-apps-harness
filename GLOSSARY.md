# Tableau Data App harness

An unattended harness that builds, critiques and rebuilds Tableau Data Apps from an inbox item.

## Language

**Run**:
One build of one inbox item, from intake to handover. A **Run** starts with no knowledge carried over from earlier **Runs** on the same data.
_Avoid_: Build (for the whole thing), job

**Loop**:
One round of build, publish, time, test, fix and critique within a **Run**. The critique is of the builder's final version, after it has fixed what the tests found.
_Avoid_: Iteration, round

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
