# Damage, loop 02

Before: `screenshots/loop-01/`. After: `tmp/style/` and `tmp/local/`. `tmp/local/` was rewritten while this check ran; the later set was read.

## Moved beat (beat 6)

- Desktop: **better**. The first state keeps the 27 empty pieces, the gold numbers and dots, and The Rookie line. The new state shows the whole face, eyes included, with 27 outlined pieces to count.
- Phone: **better**. Same gain. The eyes are small and boxed by the outlines, but can be made out.

## Desktop (tmp/style)

- 01-opening: no damage.
- 02-prizes: no damage (columns now 0 to 9, Rawhide label now gives ages).
- 03-west: no damage.
- 04-harry: no damage.
- 05-direct: no damage.
- 06-critics: no damage.
- 07-back: no damage. The age control has moved to the next state, one scroll on.
- 08-whole (new): no damage. Key, words and marks agree.
- 09-screen: no damage. The first closing question was swapped on purpose.

## Phone (tmp/style)

- 01-opening: no damage.
- 02-prizes: no damage (two more films are now named).
- 03-west: no damage.
- 04-harry: no damage.
- 05-direct: no damage.
- 06-critics: the new labels run into two squares (D2).
- 07-back: no damage.
- 08-whole (new): no damage.
- 09-screen, 10-screen: no damage.

## States (tmp/local)

- filter-headings, filter-phone: no damage.
- filter-hover-nominated: shows no tooltip. `build-log.md` puts this down to capture timing; tooltips do appear in the face-tip and tap pictures.
- filter-keys-square: no damage (the tooltip sits far from its square, as it did before).
- filter-phone-age, filter-phone-age-typed, filter-age-45, filter-age-96, filter-age-before-start, filter-age-older, filter-age-typed: "Here he is at 89" stays beside another age (D1).
- filter-age-younger-and-back, filter-age-wrong, filter-age-emptied, filter-desktop-age-wrong, filter-phone-age-wrong: no damage.
- filter-whole-face, filter-phone-whole-face: no damage.
- filter-face-tip, filter-phone-face-tip, filter-phone-tap-square: no damage.
- filter-all-titles, filter-critics-scores: no damage.

Not opened: filter-a45 and filter-desktop-age-typed (same file size as filter-age-typed), the contact sheets, and the full-page composites other than filter-phone.

## Damage

- **D1**, low, **repair**. `filter-age-45.png`, `filter-age-96.png`, `filter-phone-age.png` and the other typed-age states. The headline says "At 45" over a face with no eyes, and the text under it says "Here he is at 89". The old line ("A later photo of him, at 89, filled title by title...") stayed true at any age. Smallest change: "The photo shows him at 89. Try your own age under the face."
- **D2**, low, **repair**. `tmp/style/phone-06-critics.png`. The new "Unforgiven 96%" label clips the 90% square above it, and "Age 62" crowds the square to its left. Both squares are less clear than in loop 01. Smallest change: move "Unforgiven 96%" down a few pixels and "Age 62" to the right edge, clear of the squares.
