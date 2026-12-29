# Three dashboards, worked through

Examples, not templates. The first two use the same sales data: different questions, different arrangement. Copy the reasoning, not the boxes.

## A. A sales director: "Are we on plan, and what is holding us back?"

| Question | Compared | Measure | Chart | A pick here changes |
|---|---|---|---|---|
| Are we on plan? | This year with plan | Total sales | Number, small trend | Nothing |
| Which regions are short? | Regions with their own plan | Gap to plan | Bars either side of zero, worst first | Trend and products filter |
| Since when? | Months, this year with last | Sales | Line, last year grey | Lights the month; products filter |
| Which products? | Products with plan | Gap to plan | Bars, same scale as regions | Regions and trend filter |

```
| name, finding                    region, year, show all |
| total v plan | gap in pounds | regions on plan          |
| regions, gap to plan        | sales by month            |
| (lead: largest)             | products, gap to plan     |
```

**Why:** the gap is the answer, so it leads, not total sales. Regions and products use one scale, so a big gap looks big in both. **Links:** pick North and its own bar lights among the others; months and products become North's; total and gap become North's too. "Regions on plan" stays, and says "All regions".

## B. A product manager, same data: "Which of my products needs me this week?"

| Question | Compared | Measure | Chart | A pick here changes |
|---|---|---|---|---|
| Which one first? | Every product with last year | Change in sales | Ranked table: name, amount, change, trend | Both panels beside it filter |
| Is it everywhere? | Regions, for that product | Change | Bars either side of zero | Lights only |
| Price or volume? | The two causes | Pounds from each | Two bars, same units | Nothing |

```
| name, finding                    category, show all     |
| ranked table, scrolls inside    | picked: by region     |
| (lead: two thirds, full height) | picked: price, volume |
```

**Why:** no row of number tiles: a total answers nobody's question here. The reason sits level with the row it explains. **Links:** opens on the worst product, already picked, so the right side is never empty. The table never filters itself. Regions only light up: filtering the table by region would change the order being read.

## C. A school head: "How is my school doing against others like it?"

| Question | Compared | Measure | Chart | A pick here changes |
|---|---|---|---|---|
| Which is mine? | | | Search, first thing on the page | Everything |
| How do we do? | Mine with similar schools | Three rates | Three strips of dots, one a school, mine lit | Lights that school on every strip |
| Better or worse than before? | Mine with its own past | Same three rates | A line beside each strip | Lights the year |

```
| my school, finding               search, show all       |
| rate 1: dots, all similar schools     | rate 1: years   |
| rate 2: dots, same axis               | rate 2: years   |
| rate 3: dots, same axis               | rate 3: years   |
```

**Why:** three equal rows, on purpose: the reader weighs them against each other, and no one rate is the answer. Six small drawings are three panels, one a rate. **Links:** picks light up and never filter, because the other schools are the yardstick.
