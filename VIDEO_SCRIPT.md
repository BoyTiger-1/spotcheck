# Video script — Spotcheck (2:35)

Screen recording at 1440x900, no face, no music under the voice. Before recording:
`cd app && npm run dev`, open http://localhost:5111/#/, and in the browser console run
`localStorage.clear()` so the app starts fresh.

---

**0:00–0:15 — the problem, on screen**

*(Landing page, ACMG-23 loaded. Do not scroll.)*

> Almost every baby born in the United States has their blood tested for cystic
> fibrosis in their first week. The genetic half of that test is usually a fixed list of
> variants. This is what one of those lists actually sees.

*(Point at the East Asian column, almost entirely dark.)*

> Each spot is one disease-causing allele, in proportion to how often it really occurs.
> Lit means the panel would find it. Eighty-eight percent in European genomes. Six
> percent in East Asian ones.

**0:15–0:35 — same budget, different choice**

*(Click "The same 23, chosen for everyone". Let the spots animate.)*

> Same twenty-three variants of budget, chosen from the same public database to lift
> whoever is worst served. The worst group goes from six percent to sixty-one. European
> detection falls eight points.

*(Drag the size slider up and back.)*

> Nothing here is simulated. It is gnomAD version four and ClinVar, computed in the
> page.

**0:35–1:15 — the lab**

*(Go to Panel lab. Click "ACMG-23 (2004)".)*

> This is the workspace. Eight genes, eighteen hundred pathogenic variants.

*(Click "Affected newborn, ≥1 variant".)*

> Detection rate is abstract, so the tool restates it: this is the chance the screen
> sees at least one variant in a baby who actually has the disease. If it sees nothing,
> the screen gets reported as negative.

*(Scroll to the variant table, click a row to add a variant; bars move.)*

> Add a variant and every group moves. Below the table, the tool ranks what to add next
> for whichever group is currently worst off.

**1:15–1:45 — building a better panel**

*(Go to Build a panel.)*

> Two ways to grow a panel. Commonest alleles first, which is how these lists grew
> historically. Or choose each variant to raise the floor.

*(Drag the panel size slider.)*

> The gap between the curves is the cost of the old habit. To get every ancestry group
> above eighty percent takes sixty-four variants if you choose for the floor, eighty if
> you do not.

**1:45–2:05 — babies, not percentages**

*(Go to Births. Press "Diverse urban", then "Mostly European".)*

> Set the ancestry mix of the babies a programme screens and the percentages become
> counts: affected newborns per hundred thousand, and how many would get a screen that
> finds nothing. You can print this page.

**2:05–2:30 — does it agree with reality**

*(Go to Method, scroll to the dumbbell chart.)*

> The model never sees patient data, so I tested it against a study that did. McGarry
> and colleagues genotyped forty-six thousand people with cystic fibrosis and published
> what each panel detected by race and ethnicity. Gold is this tool's prediction from
> allele frequencies alone; white is what they observed. Mean error, five point four
> points.

*(Point at the Asian row.)*

> The one bad prediction is informative: the registry's Asian category is predicted by
> South Asian ancestry and not by East Asian ancestry. One label, two allele pools.

**2:30–2:35 — close**

*(Back to the landing page.)*

> Spotcheck. It does not diagnose anyone. It shows who a screening panel was built for,
> and what it would take to build one for everyone.

---

Total 2:35. If time is tight, cut the 1:45–2:05 births section; never cut the
validation.
