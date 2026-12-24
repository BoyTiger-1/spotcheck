# First run: watching the first sixty seconds

Method: the build was driven in a headless browser at 1440×900, 1200×750 and 390×844
with `localStorage` cleared, doing the three tasks a newcomer would do — "show me the
problem", "test my own panel", "give me something to send". Every hesitation below was
found that way, by the person building it. **No external user testing was done.**

## 1440×900

| # | Hesitation | Fix |
|---|---|---|
| 1 | The front page opened on the single-variant panel, so the first number was an outlier rather than the real policy panel. | The front page now opens on the most meaningful published list (ACMG-23 for CFTR) and names it under the controls. |
| 2 | The picture was a small block of dots in a large empty frame; it did not read as "the data". | The spot field now sizes its rings from the column width and fills the frame with as many rows as fit, with a hairline between ancestry blocks. |
| 3 | The variant-picking page opened completely empty — the first thing a newcomer saw was "No variants yet". | It now loads the published panel on arrival, so the page is working before the first click. |
| 4 | "Paste my own list" also opened empty, with no idea of what a list should look like. | It now starts with a labelled worked example (the published list, in legacy names) to type over. |
| 5 | Inner pages wasted the top third on a running masthead, pushing the work below the fold. | Non-front pages use a compact running head; the big masthead is the front page only. |
| 6 | Hovering the frontier chart rebuilt it, so the line flickered under the pointer. | Hovering now only moves the read-out; the chart redraws when the budget or the floor changes. |
| 7 | "0.0 babies a year" was a true but useless headline figure for a small programme. | The briefing counts over ten years, which is the scale at which these differences are legible. |
| 8 | Nothing told a returning visitor where they had stopped. | The front page carries a "where you left off" strip with the programme, the panel and a "pick it up" link. |

## 1200×750

| # | Hesitation | Fix |
|---|---|---|
| 9 | The three-column front page squeezed the picture to the width of a sidebar. | The lead became two columns — the story and figures on the left, the picture running full height on the right. |
| 10 | Section rails and tool columns could be pushed wider than the window by a long table. | Every grid column is `minmax(0, …)`, with the tables in their own horizontal scrollers. |

## 390×844

| # | Hesitation | Fix |
|---|---|---|
| 11 | The whole page scrolled sideways by about 1,000 px: the section index laid itself out as one long row. | The index became a self-scrolling strip that cannot widen the page; checked on every route by a browser test. |
| 12 | Eight ancestry columns of rings were unreadable at 390 px. | The field shows the four largest groups on a narrow screen and says so; the full table of numbers is below it. |
| 13 | Ancestry labels ran into each other at the top of the field. | Labels are trimmed to the width of their block before they are drawn. |

## Found on the second pass

| # | Hesitation | Fix |
|---|---|---|
| 14 | Opening the babies page straight from the front page showed 0% detection for every group, because nothing had been put on the panel desk yet. | The page falls back to the published panel, says which one it is using, and links to the desk. |
| 15 | Clicking a variant row by mistake meant hunting for it in a 160-row table to undo it. | The variant list keeps a history: an **Undo** button next to Save, and ⌘Z / Ctrl-Z. |
| 16 | The briefing showed a bare "−1.3" when the fairer panel was worse on total yield. | The figure is now printed as a positive number with the direction in the label, and a paragraph states the trade-off in words. |
| 17 | The reference desk drew eight bars where one was 25 times the others, which wasted the figure and buried the point. | It is now a single stacked bar: the European block takes three-quarters of the width, and the small groups are called out underneath with leader lines. |

## Still true after the fixes

- On a phone the storks come straight after the headline, but the buttons that change the
  panel need one swipe.
- The first visit computes two 80-variant frontiers for the composing room (about 70 ms
  on a laptop); on an old phone that is noticeable as a short pause when the page opens.
- "Ancestry group" still needs a sentence of explanation for a newcomer. It is given on
  the babies page, the data page and the method page; the front page has only one line.

## Redesign pass, 24 December 2026

Checked by driving the built site in a browser at 1440x900, 1200x750 and 390x844, not by
watching other people use it.

| # | What was wrong | What changed |
|---|---|---|
| 18 | The storks were thumbnails beside a text box, so the main point was easy to miss. | Ten large storks fill the front page, and the ones without a bundle can be seen at a glance. |
| 19 | The worst gap was hidden: in a typical birth mix a small group has almost no expected cases, so it had no stork at all. | The front page counts ten babies per group, and prints the birth-cohort totals beside it. |
| 20 | The Babies page printed the word "null" when a panel was already loaded. | Fixed, with a browser test that looks for stray "null", "undefined" and "NaN". |
| 21 | Chart labels shrank below a readable size on a phone. | Charts are drawn to the width they are shown at. |
