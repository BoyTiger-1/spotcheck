# Video script — Spotcheck (2:40)

Screen recording at 1440×900, no face, no music under the voice. Before recording:
`cd app && npm run dev`, open http://localhost:5133/#/, and in the browser console run
`localStorage.clear()` so the site opens fresh.

---

**0:00–0:20 — the front page**

*(Front page, ACMG-23 loaded. Do not scroll; ten storks fill the sky, nine without a bundle.)*

> Almost every baby born in the United States has their blood tested for cystic
> fibrosis in their first week. The genetic half of that test is usually a fixed list
> of DNA variants. This is who that list misses — in babies, before percentages.

*(Point along the ten storks, then at the large 9 in 10.)*

> These are ten babies born with cystic fibrosis in the East Asian group. A stork
> without a bundle is a screen that finds nothing. Not a baby lost: a screen with nothing
> to report. Nine in ten.

*(Scroll down to the field of rings.)*

> Underneath is the arithmetic that produces it. Each ring is one disease-causing
> allele, in proportion to how often it really occurs; red means the panel finds it.
> Eighty-eight percent in European genomes. Five and a half percent in East Asian ones.

**0:20–0:40 — same budget, different choice**

*(Scroll back up. Click "Same number, chosen for everyone". Bundles appear in flight.)*

> Same twenty-three variants of budget, chosen from the same public database to lift
> whoever is worst served. Nine in ten becomes two in ten. It is not free:
> over ten years the total missed goes from about five babies to six, and the page says so.

*(Click "Add a variant for East Asian babies" twice, then "Take it off".)*

> Nothing here is simulated. It is gnomAD version four and ClinVar, computed in the
> page.

**0:40–0:58 — make it yours**

*(Click "Set up my programme". Answer the three questions quickly: cystic fibrosis, a
diverse city, leave the budget at twenty-three, type a programme name.)*

> Three questions — which condition, whose babies, what budget — and every page is
> about your programme. No account, nothing uploaded; the answers stay in the browser.

**0:58–1:28 — pick the variants**

*(Open the Panels in the top bar, Pick the variants. Switch to "Affected newborn, ≥1 variant".)*

> Detection rate is abstract, so the page restates it: this is the chance the screen
> sees at least one variant in a baby who actually has the disease. If it sees nothing,
> the screen is reported as negative.

*(Scroll to the variant table, click a row; the bars move.)*

> Add a variant and every group moves. The gold mark is what the same budget could
> reach in that group if it had been chosen for everyone — and below the table, the
> tool ranks what to add next for whoever is worst off right now.

**1:28–1:52 — build a fairer panel**

*(Panels in the top bar, Build a fairer panel. Drag the panel size slider.)*

> Two ways to grow a panel. Commonest alleles first, which is how these lists grew. Or
> each variant chosen to lift whoever is worst served. To get every ancestry group above eighty
> percent takes sixty-four variants choosing for everyone, eighty choosing the
> commonest.

**1:52–2:14 — babies, and the honest part**

*(Babies in the top bar, Babies missed each year.)*

> Set the mix of babies you screen and the percentages become children a year — and
> here is the part I did not expect. In a diverse mix, the fairer panel finds far more
> of the worst-served group and slightly less of the largest one, so the total missed
> barely moves while the gap closes.

*(Point at the two ten-year counts standing side by side.)*

> The tool prints both numbers instead of the flattering one. Which to minimise is a
> policy decision, not arithmetic.

**2:14–2:32 — does it agree with reality**

*(Behind the numbers in the top bar, How the maths works; scroll to the dumbbell chart.)*

> The model never sees patient data, so I tested it against a study that did. McGarry
> and colleagues genotyped forty-six thousand people with cystic fibrosis and published
> what each panel detected by race and ethnicity. Red is this tool's prediction from
> allele frequencies alone; dark is what they observed. Mean error, five point four
> points.

**2:32–2:40 — close**

*(Hand it over in the top bar, Print and hand over; the briefing is on screen.)*

> And it ends with something you can hand over: a one-page briefing and a letter, with
> the limits printed inside them. Spotcheck. It does not diagnose anyone. It shows who
> a screening panel was built for, and what it would take to build one for everyone.

---

Total 2:40. If time is tight, cut the three questions at 0:38; never cut the trade-off
or the validation.
