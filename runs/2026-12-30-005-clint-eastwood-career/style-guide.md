App title: Clint Eastwood piece by piece

# Style guide

## Summary
- His face cut into 77 square pieces, one for each film or TV series; scrolling lays them out as his working life, then builds his face again from the oldest title up.
- Stopped at 60 the face is unfinished: 27 titles and all 11 Oscar nominations are still to come, and the missing pieces hold his eyes.
- On the finished face a line marks 60, and the reader can set their own age.

## Layout
- Scroll story: title screen, seven beats (`prizes`, `west`, `harry`, `direct`, `critics`, `back`, `whole`), then an end section.
- One data query, 77 rows.
- In `prizes`, `west`, `direct` and `critics` a row is a decade of his age (20s top, 90s bottom). Only the sideways position changes. Height inside a row means nothing.
- A piece is a square in every state; the five Dirty Harry pieces stretch into bars.
- Desktop: words in a left column, the pinned picture takes the rest. Phone: picture on top, words pass under it.

## Title screen
- Name "Clint Eastwood, piece by piece", the hook "You know the squint. Guess what was still ahead of him at 60.", one line saying what a piece is, the Rawhide still as a 7 x 11 mosaic, and "See what he made".

## Beats
1. `prizes`, "No Oscar nomination until he was 62. Then 11". Calendar: a row per decade, columns 0 to 9 under "Age ends in". Five gold squares with counts and win dots, a stepped dashed line at 62, large "11". Named: the five nominated films, Rawhide (with a line to its square), Gran Torino, Dirty Harry and, on the desktop, first films and Juror #2.
2. `west`, "From 40, the cowboy was the exception: 7 westerns in 57 titles". Same rows, westerns left of an upright line. Column heads name the two sides; no separate key.
3. `harry`, "The first Dirty Harry scored 89% with critics. No sequel passed 69%". Five bars from zero; the other titles wait in a strip below. Two film lines, credited to character and writers.
4. `direct`, "From 60, he acted for another director in only two of these titles". Three columns headed "Acted, another directed" (phone "Acted only"), "Acted and directed" (phone "Both") and "Directed only"; the heads carry the colour, no separate key. His 2003 line.
5. `critics`, "Critics did not score his later work any higher". Squares placed by critic score, still in decade rows; the five nominated films stay gold. Two upright lines mark the middle score before and from 62.
6. `back`, "At 60, he still had 27 titles and all 11 nominations ahead". His face from December 2019 in 7 x 11 pieces, filled from the bottom up to 60; the rest empty or solid gold. Large "27 titles still to come".
7. `whole`, "He made more than a third of these titles after 60". Every piece shows the photo, no outlines. One solid ink line, with a paper edge, separates the 50 earlier pieces from the 27 later ones. Small gold chips give the nominations on five pieces. No large number. Control "Try your age" under the face. With an age in: the line goes, later pieces empty, heading, large number, sentence and closing question follow it; "Whole face" clears it. His Esquire line beside the face, in his words, in the running text. Three set quotes in the story (two film lines, one interview).

## End section
- "Three questions to take with you", the first headed by where he stood at the reader's age (60 if none), then a folded table of all titles, sources, caveats and photo credits.

## Photos
- Greyscale. Rawhide publicity still (CBS Television, public domain). Camp Pendleton, December 2019 (U.S. Marine Corps, public domain): cropped so the eyes sit in the third row, sky darkened. Both cut into pieces; the credit says so.

## Charts
| Beat | Question | Measure | Form | Given up | Phone choice and why |
|---|---|---|---|---|---|
| prizes | When did the nominations come? | nominations by age | squares on a decade calendar | totals by decade | Same, gold squares slightly larger, names placed by hand |
| west | Was he mainly a cowboy? | westerns before and after 40 | squares either side of a line | share by decade | Same, short names |
| harry | How did critics take the five? | critic score | bars from zero | spacing by age | Same, five bars fit |
| direct | When did he direct? | titles by role and age | squares in three columns | column totals | Same, shorter heads |
| critics | Did the scores rise? | critic score by age | score strip in decade rows | exact age inside a row | Same, sideways score fits |
| back, whole | What was still ahead? | titles after an age | squares as the face | which titles | Same: face, number and control on one screen |

Three chart forms: squares, bars, score strip.

## Components
| Skill | Beat | Why needed |
|---|---|---|
| viz-scroll-story | all | one set of pieces through seven states |
| viz-transition | all | the reader follows a piece from face to calendar to face |
| viz-imagery | title, back, whole | the pieces are his face |
| viz-quote | harry, direct, whole | film lines and interview lines the user asked for |
| viz-annotation | all | named films, boundary lines, keys |
| viz-chart-form | west, harry, critics | splits and amounts |
| viz-explore | whole | "what was still ahead at my age?" |

Turned down: dashboard (read once), stepper (paragraphs), small multiples (one picture is the point), film and sound (nothing licensed), maps (nothing spatial).

## Colours
One meaning each, for the whole app.
- Page: #f4efe4, warm off-white.
- Tooltip panel: #fdfaf3.
- Text: #1d1915 headings and reading, #585047 credits and secondary labels.
- Rules and axis lines: #d8cfbd.
- Focus outline: #1d1915.
- Data: gold #956409, only "an Oscar nomination for him". White count and white dot (a win) on it.
- Data: rust #97381a, only "western".
- Data: blue #1f5a86, only "Dirty Harry film".
- Data: teal #2c6b61, only "he directed it". Solid = also acted; hollow teal outline = directed only.
- Data: grey #90887c, "every other title". Marks only, never text.
- Data: ink #1d1915 as a hollow outline, only "still to come".
- Data: #6b655d, the swatch for "photo: already made".
- Photo (greyscale) = a title already made, in the face.
- Dashed ink line = a boundary in age on a chart (40, 60, 62). Solid ink line across the finished face = 60, as its key says. Short upright ink lines in `critics` = a middle score, labelled.
- Square size and height inside a row carry no meaning. No rings, fades or shading.
- Progress: a 2px line in #585047 across the top of the chart, the beats reached.

## Type
- Headline and quotes: Zilla Slab 700 / 600. Reading: Inter. Chart labels and credits: Oswald.
- Desktop: name about 130px; heading 36px; reading 18px; chart labels 14 to 15px.
- Phone: name 44px; heading 20px; reading 17px; chart labels 13px, never smaller.

## Interactions
- Hint under each chart but the two face beats: "Point at (tap) a square to read it".
- Tooltip, three lines at most, beside its square: title; year and age; the line that matters on that beat. Same by tap, hover and keyboard (one Tab stop, arrow keys in year order).
- One control, in `whole`. Every change moves the face, heading, large number, sentence and chart description together and announces the heading. An entry that is not an age from 16 to 96 keeps the last one and says so.
- Motion: pieces travel in under 1.2 s, then rest. Reduced motion and stills draw each beat's finished frame.

## States
- Loading: title and hook show at once, the picture's room is reserved; "Loading the films" where the chart will be.
- Error: "The list of films could not be loaded. Reload the page to try again."
- Empty (no rows): "No titles came back from the data source."

## Accessibility
- Every chart has a name and a description that opens with its finding.
- Meaning never rests on colour alone: counts, dots, column heads and position repeat it.

## Exceptions
Style exception: hook: the hook is fixed word for word; "at 60" is the age the question is about and gives no finding away.
Style exception: title-screen: the face stands on the right beside a name on three lines, as the chosen direction fixes it; he faces the camera, so neither side is wrong for him.