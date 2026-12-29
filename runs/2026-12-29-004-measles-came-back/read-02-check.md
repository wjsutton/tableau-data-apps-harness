# Second read, loop 02

`S/` = `tmp/style/`, `L/` = `tmp/local/` (re-run of `tmp/read-02.json`, 35 of 35 checks passed; no controls renamed).

## Stumbles

| # | Stumble | Verdict | Picture | Why |
|---|---|---|---|---|
| 1 | "As common as in most states" | fixed | S/desktop-08, L/filter-y-alabama, y-alaska, y-wyoming, p-ny | "Near the middle of the 50 states" or "more/less common than in the middle state". California is 25th of 50 in the CSV. "Most states" is gone. |
| 2 | Labels overprint on lower state chart | fixed | L/filter-p-ny, p-ndakota, y-ndakota, y-alabama; a West Virginia state in L/filter-wall-then-end | When 1990 is not the peak, one line of text above the chart. No leader through words and none pointing at zero. |
| 3 | Crimson meant "other states" on clumps | fixed | S/desktop-05, phone-05, L/filter-col-clumps | Other states are grey, black is New York, both keyed. |
| 4 | What a column slice is | fixed | S/desktop-02, 04, 06, 07; phone-02, 04, 06, 07 | "Colour: each state's ..." on all four, both sizes. |
| 5 | Was it mild, did people die | fixed | S/desktop-02, phone-02 | Deaths and hospital stays are on the cliff beat, attributed. The wording is a new problem (below). |
| 6 | Keyboard button said "California" for every state, and covered things | partly | L/filter-y-alabama, p-alaska, p-ndakota | Now "Explore the chart: your state", right for every state, and clear of the desktop chart. On the phone it still covers the last line of the third paragraph (Alaska, North Dakota) while it has keyboard focus. |
| 7 | "1 in N" words against a "22.2" label | fixed | S/desktop-08, phone-08, L/filter-y-mississippi, y-missouri | Chart labels are in "1 in N" and match the sentences. |
| 8 | "Squares stand again", "flat tail", stretch wording | fixed | S/desktop-04, 05, 07; phone-04, 05, 07 | Plain sentence about the stretched scale; "Back on the first chart's scale, up to a million cases". |
| 9 | "2,289" with no year on desktop | fixed | S/desktop-06, L/filter-col-now | "2,289 in 2025". |
| 10 | State chart stops at 2022 | fixed | S/desktop-08, phone-08 | "State figures stop at 2022" is in the caption. |
| 11 | "From outside it"; keys listing absent colours | fixed | S/phone-04, 06, 07; desktop-04, 06, 07 | "From outside the data" everywhere. Back and now list only under 1 to 100. Answer lists only what its full scale draws. |
| 12 | Title: years direction and hatching | partly | S/desktop-01, phone-01 | Direction and span are now stated, correctly for each size. Hatched strips are still unnamed on this screen. |

## New words and marks

- Cliff: "520,154 cases a year, with about 50,000 hospital stays and hundreds of deaths (Our World in Data)." Not right word for word. "With" reads as 50,000 of these 520,154 reported cases, about 1 in 10. The article gives the hospital stays and deaths as separate yearly figures for before the vaccine, and puts real cases at 3 to 4 million. The line also has no verb or period.
- Grey means "DC, no rate" on the cliff and answer beats and "all other states and DC" on clumps. Each is keyed where it is used. No action.
- "Highest: 1 in N in YEAR. In 1990: ..." checked on Alabama: right figures, belongs to the lower chart.

## Asks

| Ask | Verdict | Picture |
|---|---|---|
| A1 makeover of the OWID state heatmap | met | S/desktop-03, phone-03 (the wall), desktop-09 (credit) |
| A2 read the source article for background | met | S/desktop-02 (deaths, hospital stays), desktop-09 (source) |

No fix removed an ask.

## Send back

1. Cliff, desktop and phone, new sentence ties the article's figures to the reported count. Smallest change: "Before the vaccine, measles also meant about 50,000 hospital stays and hundreds of deaths a year (Our World in Data)."
2. Stumble 6, phone, keyboard focus only: the button covers the end of the third paragraph. Smallest change: leave room for it below the text, or place it where it covers no words.
3. Stumble 12, title, both sizes: hatching unnamed. Smallest change: add "Hatched: no figure." to the line under the wall.
