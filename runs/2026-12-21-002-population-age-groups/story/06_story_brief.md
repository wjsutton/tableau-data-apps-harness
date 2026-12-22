# Story brief

## Summary

The world has changed shape. Since 2019 [F6] there have been more people aged 65 and over than children under 5 in the world: 808,366,312 [F4] against 654,028,322 [F5] in 2023. The number of under-5s peaked in 2017 [F7] at 697,928,078 [F8]. The same shift is on a country scale: 130 [F16] of 237 [F17] countries and territories now have more over-65s than under-5s, up from 18 [F15] in 1950. But the world is not one place. Africa (UN) now holds 28.8% [F27] of the world's people under 15, up from 10.9% [F26], while Europe (UN) is down to 5.7% [F29]. A reader can look up their own country and see where it sits between the two extremes.

## Assumptions

- "Our" is Our World in Data, using UN World Population Prospects 2024. Probable, not confirmed.
- "Countries and territories" means the 237 [F17] entities with an ordinary country code. Regions and groups are never added to them.
- "Under 15" is Under-5s plus Ages 5-14. "Total" is the sum of the five age bands.
- Rankings use the 161 [F25] countries with at least 1 million people, so tiny places do not top them.
- Region comparisons use the UN scheme, because its six continents add up to the World total.
- The data is the truth for the app: where the web gave 2018 for the world crossover, this file says 2019 [F6].

## Candidate stories

### 1. The world now has more over-65s than under-5s

**The body.** Everyone has an idea that the world is full of young people. The data says the oldest and youngest groups swapped places in 2019 [F6]. A parent, a grandparent or a taxpayer can feel the weight of that.

**The evidence.** UN estimates of people in five age bands, for each of 262 entities, 1950 to 2023. No forecasts.

**The vital clue.** The world has 6.4 times [F10] as many people aged 65 and over as in 1950, against 3.2 times [F3] for the whole population. In 1950 that group was 126,304,100 [F9] people, 5.1% [F11] of the world, and in 2023 it is 10.0% [F12]. Under-5s only grew 1.9 times [F58] and have fallen by 43,899,756 [F59] since 2017's peak [F7].

**The killer.** Your own country is probably on the same road: 130 [F16] of 237 [F17] countries now have more over-65s than under-5s, up from 18 [F15] in 1950. Nobody can see this from a single year's pyramid.

**Zoomer pairing.** Pattern first (world lines crossing), then the typical case: Ecuador, the country with the median rise in the 65+ share among the 161 [F25] countries with at least 1 million people (a rise of 2.9 percentage points [F50]). Ecuador's 65+ share went from 5.2% [F43] to 8.1% [F44], its under-15 share from 40.6% [F45] to 25.0% [F46], and 2023 [F49] was the first year its over-65s outnumbered its under-5s. Its population grew from 3,516,717 [F47] to 17,979,281 [F48].

**Caveats.** The web puts the world crossover a year earlier (2018), so the year depends on the estimate vintage. Estimates, not counts. Says nothing about why. 65+ does not mean retired.

**Suggested visuals.** First, the world's two lines crossing, with the crossover year marked: `charts/world_crossover.png`. Second, the number of countries past the crossover over time: `charts/countries_crossed.png`. Third, a country picker with the same two lines for any country.

**Confidence.** High. Tried: recomputed the crossover from the raw columns; ran it for the world, the US, Spain and South Korea and got the web's dates (the Researcher's benchmarks); the one gap is a year, explained as vintage. The world line is the World row itself, so no ranking or tiny place drives it.

### 2. Where the world's children live has moved to Africa

**The body.** The world's young people are not where they were. Anyone interested in schools, jobs and global change cares.

**The evidence.** The same file, using the UN's six continents, which add up to the World total.

**The vital clue.** Africa (UN) held 10.9% [F26] of the world's under-15s in 1950 and holds 28.8% [F27] in 2023. Europe (UN) went from 16.8% [F28] to 5.7% [F29]. Asia (UN) fell from 58.5% [F30] to 54.2% [F31] but is still the largest.

**The killer.** Africa (UN) has 583,925,019 [F32] people under 15 and 53,036,512 [F33] aged 65 and over. Its under-5s are 5.4 times [F55] the 1950 number, while the world's are 1.9 times [F58]. In Africa (UN) the young outnumber the old by far.

**Zoomer pairing.** Pattern first (region shares 1950 against 2023), then a typical country from the list. Use Ecuador again only for the national frame; the region view needs no single case.

**Caveats.** Shares, not forecasts. Regions follow the UN scheme; the OWID continents differ slightly. Africa's share of the young does not tell us what the young will do.

**Suggested visuals.** First, two stacked bars, 1950 and 2023, of the share of the world's under-15s by region: `charts/children_by_region.png`. Second, a slider over years.

**Confidence.** High on the figures; medium for "moved to", which only says shares changed. Tried: the Africa share against the same regions' counts, and the six UN continents add up to the World total (stage 4 script).

### 3. Japan at one end, the Central African Republic at the other

**The body.** People enjoy comparisons. "How old is my country?" gets a clear answer on a scale where the extremes are far apart.

**The evidence.** 2023 shares of each age band, 161 [F25] countries with at least 1 million people.

**The vital clue.** Japan has the highest share aged 65 and over, 29.5% [F20], ahead of Italy at 24.2% [F21], which is the second highest. At the other end, 49.2% [F23] of the Central African Republic is under 15, ahead of Niger at 47.0% [F24]. The middle country has 7.1% [F51] aged 65 and over and 25.2% [F52] under 15. Japan has only 11.7% [F22] under 15.

**The killer.** Pick your country and see how far it is from the middle and from both ends. "Rich countries are old" is easy to say, but the picker lets people test it themselves.

**Zoomer pairing.** The vivid case first (a three-bar comparison: Japan, Ecuador, Central African Republic: `charts/age_mix_three_places.png`), then the ranking. Ecuador is the typical case (rule in story 1).

**Caveats.** Vatican and Monaco have higher 65+ shares but are tiny (F20 caveat), so they are left out. No claim about income here: the file has income groups, but no per-country link to them. Gaps (Japan over Italy) are real in this file.

**Suggested visuals.** First, age mix bars for a chosen country against the world and the middle country. Second, a ranked strip of countries by 65+ share.

**Confidence.** Medium-high. Tried: Japan is first with and without the tiny places; Japan's lead over second-placed Italy is 5.3 percentage points [F61], so the rank is not a close call.

### 4. The world is still growing, but slowly

**The body.** "Population explosion" is a very common belief. The data shows a different shape.

**The evidence.** Year-on-year change in the sum of the five bands for World.

**The vital clue.** World growth was fastest at 2.2% [F34] in 1964 [F35] and was 0.9% [F36] in 2023. The population is still 3.2 times [F3] its 1950 size: 2,493,078,259 [F1] then and 8,091,185,162 [F2] now.

**The killer.** Growth has slowed but the total keeps rising, so "stopped growing" is wrong in the data, and growth is well below its 1964 pace.

**Zoomer pairing.** Pattern first (growth line against the total), then a typical case: Ecuador's population grew from 3,516,717 [F47] to 17,979,281 [F48].

**Caveats.** Only to 2023: no claim about when growth will end. Growth here includes migration.

**Suggested visuals.** A total line with a growth-rate line. (No draft chart.)

**Confidence.** High on numbers; this is the ranked fourth because it is less new than the first three. Tried: the growth peak (1964) matches the benchmark (the 1960s, above 2%).

### 5. Japan: smaller and older

**The body.** A single country shows the future that many others are heading for, made vivid and personal.

**The evidence.** Japan rows, 1950 to 2023.

**The vital clue.** Japan peaked in 2009 [F37] at 128,139,937 [F38] and had 124,250,923 [F39] people in 2023. Under-5s fell from 11,946,581 [F40] in 1950 to 4,142,120 [F41], while there are 36,646,281 [F42] aged 65 and over.

**The killer.** In 2023 Japan had 8.8 times [F60] as many people aged 65 and over as under-5s. It is the oldest country by share [F20], not a forecast for anyone else.

**Zoomer pairing.** The case first (Japan), then the pattern that 56 [F18] countries now have more over-65s than under-15s.

**Caveats.** Japan is the extreme, not the typical case. The data holds no forecast. "Shrinking" says nothing about why.

**Suggested visuals.** Japan's age bands over time as stacked areas.

**Confidence.** Medium. Tried: Japan's figures against the web benchmarks, and they match. [web: https://ourworldindata.org/age-structure, 2026-12-22] The killer sentence rests on the ratio 8.8 times [F60]. I did not rank every country on that ratio, so "furthest ahead" is the share ranking [F20] only: say "oldest by share".

## What the original answers

No original viz: this run is fresh from a CSV. Section not applicable.

## Questions the data can't answer

- Why the ages changed: births, deaths and migration are not in the file.
- Who works, retires or needs care: only age is here.
- What happens after 2023: no forecast in the file; the UN publishes projections separately.
- Differences by sex, town or city, or wealth within a country.

## Data health

- Completeness: OK.
- Collection bias: Caveat (modelled estimates).
- Definitions that change: Caveat (two region schemes, countries and groups mixed in one column).
- Counts read as rates: Caveat (shares must be computed; bands are different widths).
- Who is missing: Caveat (no sex, no migration, nothing after 2023).
- Totals among the rows: Caveat (World, regions and groups overlap countries).
- Outliers and duplicates: Caveat (96 [F62] big country-year jumps; 228 [F56] repeated values in 43 [F57] entities).
- Repeated or impossible values: OK.
- Benchmarks: Caveat (world crossover 2019 here, 2018 on the web).
- Layout: OK.
- Forecast: OK (none).

## Open questions for Will

- Is "Our" Our World in Data? Probable, not confirmed.
- UN re-use terms for the figures.
- Should the app show "(UN)" regions or the OWID continents? Brief uses the UN ones because they add up.
