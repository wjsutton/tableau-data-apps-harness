# Data visualisation toolbox: how award winners look, read, move and get built

*Compiled 24 December 2026 from award winners viewed live, their page code, and published research. Recommendations marked **(judgement)** are mine, not a source's.*

## The short version

1. **Pick the medium from the job.** Three of the nine latest golds pin a changing graphic while you scroll. The rest include a tap-through, a narrated flowchart, a book and a paper sketchbook.
2. **Keep the look quiet and give it one loud voice.** Winners tend to use an off-white or near-black background, a readable text font at 16 to 21px, and one distinctive headline font.
3. **Say one thing at a time.** The typical paragraph is 23 to 37 words. Colour a key word to match its marks on the chart.
4. **Open on something human or puzzling, not on the method.** Teach the chart before you make a claim with it, then come back to where you began.
5. **Use animation to show a change.** Use still charts side by side when people need to compare or read off values.
6. **A sensible default build is Svelte, D3 and a small scroll trigger.** Four of the nine golds run on Svelte.

## 1. What won, and how it works

The awards are [on hiatus until 2027](https://datavisualizationsociety.org/iib-awards/), so the newest winners are the [2024 edition, announced in June 2025](https://www.informationisbeautifulawards.com/news/680-announcing-the-2024-winners).

### The nine category golds, 2024

| Winner | How you move through it | What it leans on | Built with |
|---|---|---|---|
| [Is the Love Song Dying?](https://pudding.cool/2024/11/love-songs/) (also Most Beautiful) | Tap or arrow keys, 26 steps | One bubble per song, colour, playable clips | Svelte, D3, canvas |
| [This is a Teenager](https://pudding.cool/2024/03/teenagers/) | Scroll | One figure per person, year ticker, video version | Svelte, p5.js |
| [Office Vacancies](https://www.moodys.com/web/en/us/insights/data-stories/us-commercial-real-estate-vacancies-downtown-vs-suburbs.html) (Moody's) | Scroll over a pinned map, then pick your own city | Map that flies between cities, charts inside the text cards | Svelte, MapLibre, D3, LayerCake |
| [Famine in Sudan](https://www.reuters.com/graphics/FAMINE-RESPONSE/SUDAN/zdvxqkqxnpx/) (Reuters) | Scroll down one tall illustrated scene | Aerial drawings of people, short cards, then diagrams | Svelte, Illustrator artwork |
| [Zoonotic Web](https://vis.csh.ac.at/zoonotic-web/) | Scroll, then an open dashboard | A network that stays on screen behind the text | D3, jQuery, Bootstrap |
| [I Want a Better Catastrophe](https://flowchart.bettercatastrophe.com/) | Press play, or explore node by node | Nearly an hour of narration over 330 linked nodes | Vue, D3 |
| [The Birdsong of Sorrow above Ukraine](https://birdsong-of-sorrow-above-ukraine.github.io/) | Scroll past still pictures, with a layout switch | Hand-drawn look, one bird per life lost | p5.js, p5.brush |
| [Swiss Mountains](https://www.informationisbeautifulawards.com/showcase/6972-swiss-mountains-schweizer-bergwelten-montagnes-suisses) | Turn the pages | A 200-page printed book | Print |
| [World in Tangible Fragments](https://www.informationisbeautifulawards.com/showcase/7536-world-in-tangible-fragments) | Look and touch | Paper that is cut, stitched, woven and lit | Hand craft |

### Silver and bronze worth studying, 2024

**Reuters shows the full range of motion:**

- **[A torrent of trash](https://www.reuters.com/graphics/NORTHKOREA-SOUTHKOREA/TRASH/klvynygmjpg/)** opens with a sky of hand-drawn balloons, and the headline only appears after about 17 screens. Each wave is announced by its date and balloon count. It's built from painted images on canvas, with no 3D.
- **[Buildings wrapped in solid gasoline](https://www.reuters.com/graphics/BUILDING-FIRES/byprqyryzve/)** uses 15 short videos and no live 3D. It opens on real footage of the fire, moves to a rendered model, then a cutaway building. In the cutaway, each scroll step plays its own clip and pauses the last one.

**Others:**

- **[Vertical Momentum](https://krisztinaszucs.com/blog/20241211_highjump/)** (Krisztina Szucs): her write-up uses scroll steps to swap still images, one design change at a time. It's the simplest scroll build here and one of the clearest.
- **[The Roots of Racism](https://rootsofracism.taaf.org/)** (The DataFace): a vertical rail of dots fills in as you move between chapters. Svelte, D3 and GSAP.
- **[Transport electrification](https://ici.radio-canada.ca/info/2024/voitures-electriques/trajets-voyages-vehicules-quebec/)** (Radio-Canada): starts with one huge number, then shows it as rows of cartoon cars. React and GSAP.
- **[Games of two eras](https://multimedia.scmp.com/infographics/sport/article/3270445/olympics-games-2024/)** (South China Morning Post): illustrated comparisons of 1924 and 2024, with a drag slider between the two medals. No scroll animation that I could find.

**Off-screen work did well too:** [Databeads](https://databeads.eu/) turns data into bracelets, [Material Interactions](https://archivy.net/art-and-design/material-interactions-data-driven-community-quilting/) makes quilts with the public, and [Data Vandals](https://datavandals.com/hello-from-the-data-vandals) staged an exhibition.

### The nine category golds, 2023

From the [2023 winners list](https://www.informationisbeautifulawards.com/news/636-information-is-beautiful-awards-2023-the-winners):

| Winner | Form | Built with |
|---|---|---|
| [Atlas of Sustainable Development Goals](https://datatopics.worldbank.org/sdgatlas/) (also Most Beautiful) | 17 scroll stories, with a numbered chapter rail and a "your country" setting | Svelte |
| [On Upward Mobility](https://pudding.cool/2022/11/upward-mobility/) (The Pudding) | Personal essay with scroll charts in a W.E.B. Du Bois style | Svelte, Scrollama, D3, SVG |
| [The collapse of insects](https://www.reuters.com/graphics/GLOBAL-ENVIRONMENT/INSECT-APOCALYPSE/egpbykdxjvq/) (Reuters) | Scroll, with specimen images and proportional diagrams | Svelte, D3, Illustrator artwork |
| [Turkey's toxic dust](https://www.reuters.com/graphics/TURKEY-QUAKE/TOXINS/znvnbmyrzvl/) (Reuters) | Scroll, with painted dust, video and a simulation clip | Svelte |
| [How do we compare?](https://lindseypoulter.com/wdvp/) (Lindsey Poulter) | Dashboard written as a sentence you edit | SVG, library unknown |
| [Ripple Effect](https://www.dorseykaufmann.com/rippleeffect) (Dorsey Kaufmann) | Installation: water quality data becomes sound, which ripples water | Speakers, water, light |
| [Say "Cheese" with your Chart](https://webbzhou.cargo.site/Say-Cheese-with-your-Chart) | Printed handbook of 74 charts | Print |

The other two golds, by CNN and USA Today, aren't covered here.

### What they share

- **One mark usually means one real thing:** a song, a person, a life. That is what makes movement meaningful, because you can follow it.
- **You learn the picture once.** The same visual then changes, rather than a new chart appearing each time.
- **Guided first, open later.** Teenager, Zoonotic Web and Moody's all walk you through, then let you explore.
- **Movement is often cheaper than it looks.** Many of these use painted images, artwork swaps or short video clips, not live 3D.
- **There is a second way in.** Teenager offers a video to people who don't want to scroll. Catastrophe lets you listen or click.

> **Correction to your November scrollytelling playbook:** it filed *Is the Love Song Dying?* among scroll examples. The live piece doesn't scroll. It is a stepper, which matters for section 7.

## 2. How they look: layout, type and colour

I measured these on the live pages in a desktop-sized window. Word counts are approximate and include labels and notes.

### Type and background

| Piece | Background | Headline font | Reading text |
|---|---|---|---|
| Love Song | Warm cream | Tiempos (serif), modest size | Tiempos, 16px on the chart steps |
| Teenager | Dark plum | Tiempos, only 27px | Tiempos, 18px |
| Moody's | Navy and white | Financier (serif), 153px | GT America (sans), 18px |
| Sudan famine | Sand | Knowledge (sans), 45px | Freight Text (serif), 20px |
| Trash balloons | Cream, then white | Knowledge, 45px | Freight Text, 20px |
| Cladding fires | Black | Knowledge, 45px | Freight Text, 20px |
| Insects | Off-white | IM Fell (antique serif), 64px | Freight, 21px |
| Upward Mobility | Cream | A Du Bois style display font, 86px | Tiempos, 18px |
| Zoonotic Web | White | Neue Haas Grotesk (sans), 61px | Same family, 16px |
| Birdsong | Pale pink, deep blue panel | Handwriting font, 200px | Calluna (serif), 20px |
| Roots of Racism | Near-black | Damien Display, 200px | Beausite (sans), 18px |
| Games of two eras | Stone grey | Merriweather (serif), 50px | Merriweather, 16px |

### Patterns in the type

- **The headline font carries the subject; the reading font stays plain.** An antique book face suits insect specimens. Handwriting suits mourning. A Du Bois style face signals the history behind the charts.
- **Reuters changes the mood, not the system.** Its three 2024 pieces share the same fonts, sizes and 660px column. Only the background, colour and artwork change.
- **Text gets room.** Line height is mostly 1.4 to 1.6 times the font size.
- **Serif to read, sans to label** is the most common split. Reuters, Upward Mobility, Birdsong and the South China Morning Post all do it.

### Patterns in the layout

- **A single narrow column for reading**, mostly 575 to 660px wide.
- **The graphic breaks out to full width**, while the text stays narrow.
- **Three ways to place text on a graphic:** a card that scrolls over it (Moody's, Sudan, Zoonotic Web), a line above it (Love Song), or words set inside a gap in the picture (Birdsong).
- **Length is mostly picture and pause.** Teenager runs to 87 screens but only about 1,800 words.

### Patterns in the colour

- **Few pages use pure white.** Cream, sand and stone feel warmer and let white cards stand out.
- **Dark backgrounds go with heavy subjects:** cladding fires, hate incidents, a hard childhood.
- **Grey is the default for data.** Colour arrives only for what the text is talking about.
- **Two eras, two colours.** Games of two eras sets 1924 in navy and 2024 in pink, in the labels as well as the drawings.

## 3. How they present facts

| Technique | How a winner does it |
|---|---|
| **Say what one mark means first** | Love Song tells you each bubble is a song before making any claim |
| **Give a big number its own space** | The trash story shows date, wave, number, unit, and nothing else |
| **Turn size into something familiar** | Moody's compares empty office space to about 300 One World Trade Centers |
| **Colour the word to match the mark** | "Heartache" sits in a blue box while blue bubbles light up |
| **Ask, then answer** | Love Song keeps asking if a new song type rescues the trend, then replies |
| **Attach a person to a statistic** | Teenager starts with Alex, one of hundreds |
| **Let people check it themselves** | Love Song plays the songs. Moody's lets you pick a city |
| **Keep the caveat close** | Teenager puts data limits in small type on the same card |
| **Own the judgement** | Love Song says "we think" and lets you change its definition |
| **Date it and keep it current** | Birdsong lists each data update and explains its limits |

### Length of a beat

| Piece | Typical paragraph | Total words |
|---|---|---|
| Teenager | 23 words | 1,800 |
| Trash balloons | 27 words | 1,200 |
| Upward Mobility | 27 words | 1,600 |
| Cladding fires | 30 words | 3,200 |
| Love Song | 34 words a step | 900 |
| Zoonotic Web | 34 words | 1,300 |
| Sudan famine | 37 words | 5,300 |
| Insects | 37 words | 2,700 |

An investigation can run long. An explainer or essay usually lands between 900 and 1,800 words.

## 4. Story beats

### Four structures worth copying

**The changing answer** (*Is the Love Song Dying?*, 26 steps)

1. A provocation: a grumpy online comment.
2. The question, alone on screen.
3. All the data, and how to read it.
4. The obvious answer: it looks like yes.
5. A twist: that definition of love is too narrow.
6. A loop: name a new type, play three examples, add it to the chart, check the answer again.
7. The real answer: love songs changed rather than died.
8. Over to you: change the definition yourself.

**One, many, one** (*This is a Teenager*)

1. Meet one person.
2. Meet everyone else.
3. Learn the rule that groups them.
4. Move through time, pausing at key years.
5. Step out for wider context in plain charts.
6. Return to the first person.
7. Say who is responsible, then open the data.

**How it should work, how it broke** (*Sudan famine*)

1. A scene you can walk through.
2. The headline, which arrives after the scene.
3. How the warning system is meant to work.
4. What stops it working.
5. The human cost.
6. What the response is up against.

**Evidence, then mechanism** (*Cladding fires*)

1. Real footage, with a clock running.
2. The death toll.
3. What experts blame.
4. The material, taken apart.
5. How fire climbs a building, one clip at a time.
6. The earlier disaster, and how many buildings remain.

### What the beats have in common

- **The hook comes before the headline** in the Sudan and trash pieces, and before the question in Love Song.
- **The first beat is concrete:** a comment, a teenager, a fire, a boy catching fireflies, a mother's remark.
- **The ending returns to the opening.** Teenager goes back to Alex, insects to the same scientist, and Upward Mobility to the author's family.
- **Some turn on a wrong first impression.** Love Song rejects its obvious answer at step 8. The insects story admits it's easy to think insects are fine, then shows otherwise.
- **Method and sources usually come last**, out of the story's way but easy to find.

### A ten-beat template (judgement)

| Beat | Job | Words |
|---|---|---|
| 1. Hook | One person, object or claim | 10 to 25 |
| 2. Question | The one thing this answers | 5 to 15 |
| 3. Key | What one mark means | 20 to 35 |
| 4. Whole | Show all the data in grey | 15 to 30 |
| 5. First finding | Colour one group | 25 to 35 |
| 6. Turn | Why that isn't the full story | 20 to 40 |
| 7. Build | Two to four more findings, same pattern each time | 25 to 35 each |
| 8. Answer | Reply to beat 2 plainly | 20 to 40 |
| 9. Return | Back to the opening person or object | 20 to 40 |
| 10. Explore | Open the data, then method and sources | As needed |

### A starting style (judgement)

Free fonts that give a similar feel. Swap the headline font to suit the subject.

```css
:root{
  --bg:#FBF7EF; --ink:#262626; --quiet:#C9C5BC; --accent:#D2452D;
  --head:"Fraunces",serif;        /* the loud voice */
  --read:"Source Serif 4",serif;  /* the story */
  --label:"Inter",sans-serif;     /* axes, notes, cards */
}
body{background:var(--bg);color:var(--ink);font:400 20px/1.5 var(--read)}
.text{max-width:640px;margin:0 auto;padding:0 20px}
h1{font:600 clamp(40px,8vw,88px)/1.05 var(--head)}
.label{font:400 15px/1.35 var(--label)}
.key{background:var(--accent);color:#fff;padding:0 .3em;border-radius:3px}
```

## 5. The toolbox: when to use what

The "use" and "skip" advice is **(judgement)**, informed by the winners and the evidence in section 6.

### Guiding the reader

| Medium | Use it when | Skip it when |
|---|---|---|
| **Annotation and text** | Always. It carries the point if everything else fails | Never |
| **Layout and small multiples** | People must compare accurately | You have one surprising change to reveal |
| **Scroll story** | One visual changes through 4 to 10 states | Readers want to look up a number |
| **Stepper (tap or click)** | Each beat needs full attention, or phones come first | There's a lot of text between beats |
| **Open exploration** | People ask "what about me, or my area?" | You haven't yet told them what matters |

### Adding richness

| Medium | Use it when | Skip it when |
|---|---|---|
| **Animated transition** | The same items regroup, reorder or change value | The two views share no data |
| **Illustration** | Explaining a mechanism, or setting a tone | It would only decorate the chart |
| **Photography** | Readers need proof, or a human face | It competes with the data behind it |
| **Video** | Real footage, a complex 3D render, or social sharing | Readers need to interact or select text |
| **3D and maps in motion** | Shape, height or place is the story | The data has no spatial meaning |
| **Sound** | Sound is the subject, or a voice adds intimacy | It would be the only way to get the message |
| **Print and physical** | Slow attention, exhibitions, gifts, events | Data changes often |

Three examples of the medium matching the subject:

- **Sound:** the love song piece lets you play the songs being classified.
- **Video:** the cladding story uses real footage for proof and rendered clips for explanation.
- **3D:** [Culture in the Crosshairs](https://www.informationisbeautifulawards.com/showcase/4823-culture-in-the-crosshairs), an earlier gold from ABC News Australia, flies through laser scans of damaged Ukrainian buildings. The data loads in blocks so older phones can cope.

## 6. When animation helps, and when it hurts

### What the studies found

| Study | Finding |
|---|---|
| [McKenna and others, 2017](https://www.microsoft.com/en-us/research/wp-content/uploads/2017/08/VisualNarrativeFlow-EuroVis2017.pdf) (240 people, one story) | Animated transitions scored higher for engagement than static visuals. Comprehension showed no major differences. Scrolling and stepping were not significantly different |
| [Robertson and others, 2008](https://www.microsoft.com/en-us/research/?p=145396) | For presenting trends, animation was fastest and most enjoyed, but caused many errors. For analysis it was the least effective, and small multiples were more accurate |
| [Heer and Robertson, 2007](https://idl.cs.washington.edu/files/2007-AnimatedTransitions-InfoVis.pdf) | Animation helps people keep track of the same object as it changes. They advise staging complex changes, and warn against morphing one thing into something unrelated |
| [Oesch, master's thesis](https://jonasoesch.ch/portfolio/lost-in-transition/) (56 people) | Animated items were mentioned more often by readers, who also scrolled back and forth less |

The evidence isn't all one way: [a later review](https://arxiv.org/html/1604.00080v1.pdf) notes a study that found staggering the movement of items had negligible benefit.

**In practice:** animation buys attention and continuity. It doesn't reliably buy understanding, so the still frame at the end of each move must make the point alone.

### Six good reasons to animate (judgement)

1. **Continuity:** these are the same people, now grouped differently.
2. **Attention:** look here, not there.
3. **Build-up:** add one layer at a time so a complex chart isn't a wall.
4. **Time:** the change happened in this order, as in Szucs's replays.
5. **Scale:** pull back from one person to everyone.
6. **Process:** show how something spreads, flows or fails.

### Reasons not to

- It only makes charts "arrive". Fades on every block slow readers down.
- Readers must hold the earlier value in memory. Show both states instead.
- Many things move in different directions at once.
- The subject calls for stillness. Birdsong's main canvases are drawn once and don't loop.

## 7. Moving between sections

This is the pattern for what you described: announce the section, bring in the data, highlight the point.

### The sequence (judgement on timings)

| Beat | What happens | Roughly |
|---|---|---|
| 1. Announce | Chapter colour and heading change | 0 to 0.3s |
| 2. Move | The same marks travel to new positions | 0.3 to 0.9s |
| 3. Highlight | Everything else goes grey, one thing takes the colour | 0.9 to 1.2s |
| 4. Explain | The annotation is there to read, and nothing moves | Until they scroll on |

Those timings fit [Microsoft Research guidance](https://www.microsoft.com/en-us/research/wp-content/uploads/2010/01/Robertson_Vizualization_and_Interaction_RFS_071210.pdf) of half a second to a second per transition. The labels in the love song piece move in 0.8 seconds.

### Ways winners signal "new section"

- **Colour-coded progress bar.** The love song bar has 26 segments, coloured by chapter. The key word in the sentence gets the same colour, and so do the bubbles. This is the neatest answer to your question.
- **A progress rail.** Moody's fills a thin bar under its header. Roots of Racism and the World Bank atlas put a chapter rail down the left side.
- **A big number or date alone.** The trash story gives each balloon wave its own title card.
- **A ticker.** Teenager keeps the years on screen, and some scroll steps contain nothing but the next year.
- **A change of pace.** Teenager breaks out of the animated scene for ordinary text and simple line charts, then returns.
- **Return to a character.** It checks back in on Alex between big population views.

### Three ways to drive the motion

| Type | How it behaves | Best for |
|---|---|---|
| **Triggered** | Text reaches a line, the animation or clip plays by itself | Default for charts and explainer clips. Never leaves a chart half-changed |
| **Scrubbed** | Motion follows the scroll exactly, both ways | Journeys, zooms, video, drawing a line over time |
| **Stepped** | Tap to advance | Short beats, phones, presentations |

Avoid taking over the scroll speed or direction. Reuters' own horizontal scroller still runs on normal vertical scrolling.

### A minimal working example

I tested this in Chrome at phone size: scrolling down, back up, and with reduced motion on. The data is made up. Save it as an `.html` file to try it.

```html
<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<style>
:root{--s:1ms}                                            /* motion off by default */
@media (prefers-reduced-motion:no-preference){:root{--s:1s}}
body{margin:0;font:18px/1.5 system-ui}
.graphic{position:sticky;top:0;height:60svh;background:#fff;padding:16px;box-sizing:border-box}
.bars{display:flex;gap:8px;align-items:end;height:70%}
.bars i{flex:1;height:calc(var(--v)*1%);background:#bbb;
  transition:height calc(.6*var(--s)) calc(.3*var(--s)),      /* 2. data moves  */
             background calc(.3*var(--s)) calc(.9*var(--s))}  /* 3. then highlight */
.bars i.hot{background:var(--c)}
h2{color:var(--c);transition:color calc(.3*var(--s))}          /* 1. new chapter */
.step{min-height:80svh;padding:16px}
.step:last-child{min-height:100svh}
</style>
<div class="graphic"><h2 aria-hidden="true"></h2><div class="bars" aria-hidden="true"></div></div>
<main>
<section class="step" data-c="#7a4fd0" data-v="30,45,60,80" data-hot="3"><h3>Growth</h3><p>D leads, at 80.</p></section>
<section class="step" data-c="#0a7d5a" data-v="50,48,40,35" data-hot="0"><h3>Reversal</h3><p>A overtakes D, 50 to 35.</p></section>
<section class="step" data-c="#c2410c" data-v="50,90,40,35" data-hot="1"><h3>Outlier</h3><p>B jumps to 90.</p></section>
</main>
<script>
const g=document.querySelector('.graphic'),bars=g.querySelector('.bars');
bars.innerHTML='<i></i>'.repeat(4);                       // same 4 elements all story long
function show(el){
  g.style.setProperty('--c',el.dataset.c);
  g.querySelector('h2').textContent=el.querySelector('h3').textContent;
  el.dataset.v.split(',').forEach((v,i)=>{
    bars.children[i].style.setProperty('--v',v);
    bars.children[i].classList.toggle('hot',i==el.dataset.hot);
  });
}
const io=new IntersectionObserver(es=>es.forEach(e=>e.isIntersecting&&show(e.target)),
  {root:document,rootMargin:'-75% 0px -25% 0px'}); // root:document, or the margin is ignored inside Tableau's frame
                                                            // trigger line 75% down the screen
document.querySelectorAll('.step').forEach(s=>io.observe(s));
</script>
```

Three ideas worth copying from it:

- **The same four bars live through the whole story**, so readers track them.
- **All timing hangs off one variable**, `--s`. People who ask their device for less motion get instant changes. The Pudding's starter does the same.
- **The words sit in normal page text**, so nothing is lost if the graphic fails.

### Accessibility and phones

- Movement that starts by itself, runs over five seconds and sits beside other content [needs a pause control](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide). This is a basic (level A) requirement.
- Motion can make people ill, so [support reduced-motion settings](https://w3.org/WAI/WCAG21/Understanding/animation-from-interactions).
- The Pudding's starter goes further: a visible switch swaps the scroll version for stacked still graphics.
- On phones, Reuters advises `lvh` or `svh` height units over `vh`, because the address bar resizes the screen.

## 8. The tech underneath

### What the toolkits show

I checked each page's own code as it loaded. The "Built with" columns in section 1 come from that, from published code, or from the makers' notes.

- **Svelte runs four of the nine 2024 golds and four of the 2023 golds.** One 2024 gold uses Vue, one uses plain D3 with jQuery, and one uses p5.js with no framework.
- **Old and simple still wins gold.** Zoonotic Web runs on a 2019 version of D3 with jQuery.
- **Newsrooms draw a lot in Illustrator.** Reuters and the South China Morning Post export artwork with ai2html-style tools, then swap or layer it as you scroll.
- **GSAP appeared in two of the medallists I checked**, and in none of the golds whose code I could read.
- **I found no live 3D engine on any page whose code I could read.** The World Bank atlas was the one I couldn't. The 3D I saw was rendered in advance and played as video.

### Toolkits you can reuse

| Who | What you get |
|---|---|
| [The Pudding starter kit](https://github.com/the-pudding/svelte-starter) | Svelte, D3, SveltePlot, LayerCake templates and a small scroll component |
| [Reuters Graphics components](https://github.com/reuters-graphics/graphics-components) | Svelte scroll layouts, MapLibre maps, Lottie, scroll-driven video, and a deck.gl pattern |
| [ABC News Australia](https://github.com/abcnews/svelte-scrollyteller) | A scroll component for Svelte, with an older React version |
| [Interactive Flowchart](https://github.com/uclab-potsdam/interactive-flowchart) | The Better Catastrophe template, for your own narrated flowcharts |
| [Birdsong code](https://github.com/birdsong-of-sorrow-above-ukraine/birdsong-of-sorrow-above-ukraine.github.io) | A readable p5.js example with no framework |

### Choosing a library

| Job | Start with | Move up to |
|---|---|---|
| Know which step is on screen | [Scrollama](https://github.com/russellsamora/scrollama), or 10 lines as above | GSAP ScrollTrigger |
| Progress bars, simple reveals | Plain CSS scroll animations | GSAP |
| Pinned, scrubbed, multi-part scenes | GSAP ScrollTrigger | GSAP with Three.js |
| Charts | D3 for scales, Svelte or React for drawing | LayerCake or SveltePlot |
| Up to a few thousand shapes | SVG | Canvas |
| Thousands of moving marks | Canvas | WebGL (PixiJS, regl, deck.gl) |
| Hand-made or generative look | p5.js | Custom shaders |
| Maps | MapLibre | deck.gl on top |
| 3D scenes | Pre-render in Blender as video | Three.js, live |
| Vector motion from a designer | Lottie | SVG animation in code |
| Video tied to scroll | ScrollyVideo.js | Image sequence on canvas |

*The start-with and move-up pairings are (judgement).*

### What changed recently

- **CSS can now do scroll animation in every major browser.** [Firefox 159 completed the set on 27 October 2026](https://infoq.com/news/2026/12/firefox-159-scroll-animations/). It runs smoothly even when the page is busy. The article says pinned scenes still need a library. Treat it as an enhancement for now, because older browsers won't have it.
- **GSAP is free, including for commercial work, but not open source.** [Its licence](https://zumkai.com/en/post/gsap-free-license) bars [building a competing no-code animation tool](https://www.aicssanimations.com/guides/scroll-animation-examples).

### Notes from Reuters on video and Lottie

- Scroll-driven video: 24 frames a second is recommended. Heavier files can crash phones, and a separate phone version helps.
- Lottie suits light vector motion. It is a poor fit for big images, complex effects, or text that must stay readable by screen readers.

### Which route for you (judgement)

- **No code:** Flourish. One vendor comparison says scroll stories now need [a Publisher or Enterprise plan](https://scrollytelling.ai/scrollytelling-tools/), so check before promising it.
- **Some code:** The example above with SVG charts, plus Scrollama if you want more control.
- **Best all-round:** The Pudding's Svelte starter. It already covers scroll, charts and motion settings.
- **Showpiece:** Render one scene in Blender and play it as short clips, one per scroll step, as Reuters did. Use live Three.js only if readers need to steer it.

## 9. The makers' wider work

- **Liuhuaying Yang** (Impressive Individual gold): [Seeing Agent-based Modelling](https://www.informationisbeautifulawards.com/showcase?pcategory=gold&type=awards) explains simulation through a city that loves sushi. Zoonotic Web also [toured as an exhibition piece](https://csh.ac.at/news/data-visualization-whats-it-all-about/), and she supervised a card game about supply-chain risk.
- **Krisztina Szucs:** [animated results for other sports](https://krisztinaszucs.com/blog/20220829_gif/index.html), including swimming. Good for short looping motion.
- **Alvin Chang:** *Who Killed the World?*, on science fiction growing darker, also for The Pudding.
- **David Mora and Michelle Jia:** they credit Shirley Wu's [Hamilton piece](https://pudding.cool/2017/03/hamilton/) as a heavy influence. Compare the two to see one idea evolve.
- **Shirley Wu and Nadieh Bremer:** [Data Sketches](https://www.datasketch.es/), an earlier gold winner, is a year of 12 experiments.
- **Simon Scarr** (Reuters): [his portfolio](http://www.simonscarr.com/) includes the insects gold winner and simulations of virus spread.

## 10. A quick chooser

1. **What changes in the story?** Nothing: use a strong still chart. Something: go to 2.
2. **Is it the same items changing?** Yes: animate them. No: cut to a new chart cleanly.
3. **Must people compare exact values?** Yes: show both states side by side, even if you also animate.
4. **How much text sits between beats?** A line: use a stepper. A paragraph: use scroll.
5. **Does the subject have a sound, shape or place?** If so, that is where to spend your one showpiece.
6. **Turn all motion off. Does it still make sense?** If not, fix the still version first.

## From your earlier reports

Two findings from your December report on forms and formats fit here. I'm repeating its figures, not re-checking them.

- **Scroll stories engage more, but aren't proven clearer.** In a 454-person study, readers preferred them to plain text, and understanding was statistically similar.
- **Screen-reader users are badly served.** They got 34% of chart questions right, against 87% for others. A hidden data table helped most.

Your November scrollytelling playbook has the deeper scroll detail: 12 techniques, 26 examples and an intake questionnaire. It is best kept as a companion to this guide.

## How far to trust this

- **Seen live:** 18 winners: seven of the 2024 golds, five of the 2023 golds and six silver or bronze. I sampled parts of each rather than every step.
- **Style measurements** come from twelve of them, at desktop size only. Phone layouts will differ. The patterns describe these twelve, not every entry, and don't prove that a style wins.
- **Story beats are my reading** of the text and headings, not the makers' own outlines.
- **"Built with" is a minimum.** Tools used beforehand, such as Blender or After Effects, wouldn't show in the page.
- **Studies** were read as abstracts, extracts or summaries. The McKenna study tested one story, and its stepper and scroller differed in several ways at once.
- **Left out by choice:** winners I couldn't open, and anything from before 2023.
