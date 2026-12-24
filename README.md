# Spotcheck

**Who does your genetic screening panel miss?**

Newborn and carrier screening mostly work by testing a fixed list of variants. Those
lists were drawn up where the data was, and the data was mostly European. Spotcheck
measures the consequence from public data: for any panel, in any of eight
recessive-disease genes, it computes how much of the disease that panel can actually
see in each genetic ancestry group — then builds a panel of the same size that lifts
whoever is worst served, and writes the briefing you would hand to the person who
decides.

The front page is a sky with ten large storks: ten babies born with the condition in one
ancestry group. A stork with a bundle is a screen that finds a variant. A stork without
one is a screen that finds nothing; it does not mean a baby lost. Switch from the
published panel to a fairer one of the same size, or add a single variant, and bundles
appear in flight. Everything runs in the browser. No server, no account, nothing to upload, no individual's genetic
data anywhere in it.

![The front page](docs/01-front.png)

## The finding, in one line

The 23-variant CFTR panel that US laboratories used for two decades covers **87.7%** of
the cystic fibrosis alleles carried by European-ancestry genomes and **5.5%** of those
carried by East Asian-ancestry genomes. Twenty-three variants chosen from the same
public data to lift the worst-served group reach **61.3%** there, and still hold
**79.8%** in European genomes.

![The same budget, chosen for everyone](docs/02-chosen-for-everyone.png)

## Six sections, eleven pages, one job

The bar at the top opens six sections: Front page, Start here, Panels, Babies, Hand it
over, Behind the numbers. Each has its own colour.

| Page | What you do there |
|---|---|
| **Front page** | Ten storks for one ancestry group, with a small flight for each of the eight groups underneath: choose one to bring it forward. Switch panel or add a variant and the count changes in large type, with the total missed in a birth cohort beside it. Below, the same panel as a field of alleles, one ring each, for eight conditions and any budget. |
| **Set up my programme** | Three questions — which condition, whose babies, what budget — and every other page is about your programme. Takes about half a minute. |
| **Pick the variants** | Load a published panel, add and drop variants, see every group move. Ranked "what to add next" for the group currently worst served. Save, share by link, export CSV. |
| **Build a fairer panel** | Grow a panel one variant at a time under two rules, commonest first and chosen for everyone, and read what fairness costs. Adopt the result onto the desk. |
| **Babies missed each year** | Your ancestry mix and your birth numbers turn detection rates into children: a flight of storks, one per group, where a stork flying empty is a baby whose screen finds nothing. The two ten-year counts — your panel against the same number of variants chosen for everyone — stand side by side. Printable. |
| **Paste my own list** | Paste the list your laboratory, state programme or class uses. HGVS, gnomAD ids and legacy names (`F508del`, `35delG`, `HbS`) all parse, in the page. |
| **Compare two panels** | Pin two panels — published, generated, pasted or saved — and print the difference group by group, with a flight of storks on each side drawn to one scale. |
| **Print and hand over** | A one-page briefing and a plain-text letter to the programme director, both carrying the limits with them. |
| **My saved work** | Saved panels with what each reached, and a dated record of your work, with links back into it. |
| **Who is in the data** | Why the gap exists: who is actually in the database, and where uncertain classifications pile up. |
| **How the maths works** | The arithmetic, the validation against an independent registry study, and what the tool cannot tell you. |

| Pick the variants | Build a fairer panel |
|---|---|
| ![Pick the variants](docs/03-pick-the-variants.png) | ![Build a fairer panel](docs/04-build-a-fairer-panel.png) |

| Babies missed each year | Print and hand over |
|---|---|
| ![Babies](docs/05-babies-missed-each-year.png) | ![Edition](docs/07-print-and-hand-over.png) |

## The computation

For an ancestry group *p*, the modelled disease allele pool is the sum of allele
frequencies of every variant ClinVar calls pathogenic or likely pathogenic with at
least one review star:

```
q(p) = Σ_v AF(v, p)
```

A panel sees a share of that pool, `d(p) = Σ_{v ∈ panel} AF(v, p) / q(p)`. An affected
newborn carries two disease alleles, so the chance a screen sees at least one is
`1 − (1 − d)²` and the chance it sees both is `d²`. Carrier frequency is `2q(1 − q)` and
affected births are `q²`, both under Hardy–Weinberg within the group.

Panel design is the interesting half. **Commonest-first** adds the variant with the
highest mean frequency across groups, which is how panels have historically grown.
**Chosen for everyone** (floor-first) is a greedy maximin search: at each step it adds the variant that
leaves the worst-served group highest, breaking ties by the sum of log detection rates
(proportional fairness) and then by total detection, followed by two rounds of exchange
moves testing every panel member against every variant not on the panel. Both
80-variant frontiers over CFTR's 449 modelled variants compute in about 0.1 s, so every
curve in the app is recomputed live rather than stored.

Variants that are not single disease-causing alleles are handled explicitly rather than
silently: the CFTR poly-T 5T allele and the adjacent TG tract are never counted, and
variants of varying clinical consequence (R117H, GJB2 V37I and M34T, ACADM c.199T>C and
others) are excluded from the pool by default with a visible switch to include them.
Without that handling the model gives a European CF carrier frequency of about 1 in 8,
which is wrong by a factor of three.

## The trade-off the tool refuses to hide

Raising the floor is not free. In a diverse birth mix (30% European, 22% African, 25%
Admixed American, 12% East Asian, 7% South Asian ancestry), cystic fibrosis affects
about 16.6 births per 100,000. ACMG-23 leaves about 1.04 of those per 100,000 with a
screen that finds nothing; a floor-first panel of the same size leaves about 1.06 — it
finds far more of the worst-served group and slightly less of the largest one, so the
*gap* narrows while the *total* barely moves or rises.

Which of those a programme should minimise is a policy choice, not an arithmetic one.
Spotcheck prints both numbers on the briefing and says so in the letter.

## Does it agree with reality?

The model never sees patient data, so a patient study is a fair test. McGarry et al.
(2023) genotyped 46,729 people with cystic fibrosis in the CF Foundation Patient
Registry and published what each panel detected, by race and ethnicity. Predicting
those sixteen published figures from population allele frequencies alone:

| Panel | Registry group | Ancestry group used | Predicted ≥1 | Observed ≥1 |
|---|---|---|---|---|
| F508del alone | White, non-Hispanic | European (non-Finnish) | 93.7% | 87.5% |
| F508del alone | Black / African American | African / African-American | 53.5% | 53.7% |
| F508del alone | Hispanic | Admixed American | 67.2% | 66.1% |
| F508del alone | Asian, non-Hispanic | South Asian | 51.8% | 41.9% |
| ACMG-23 | White, non-Hispanic | European (non-Finnish) | 98.5% | 95.3% |
| ACMG-23 | Black / African American | African / African-American | 78.3% | 73.4% |
| ACMG-23 | Hispanic | Admixed American | 83.8% | 81.0% |
| ACMG-23 | Asian, non-Hispanic | South Asian | 59.5% | 56.2% |

Across all sixteen comparisons (both the ≥1 and the two-variant figures) the mean
absolute error is **5.4 percentage points**, 15 of 16 are within 10 points, and the
largest single error is 12.1 points. Two independent sanity checks: the model gives a
European CF carrier frequency of 1 in 25.6 against a textbook 1 in 25, and a sickle
trait carrier frequency of 13% in African-ancestry genomes against under 1% in European
ones.

The informative disagreement is the registry's "Asian, non-Hispanic" category. The South
Asian ancestry group predicts it to within 10 points; the East Asian group predicts
about 11% against an observed 56.2%. One census label covers ancestries whose CFTR
allele pools barely overlap, which is the clearest demonstration in the tool that race
and genetic ancestry are different things.

![How the maths works](docs/11-how-the-maths-works.png)

## Limits

- gnomAD is a population reference, not a disease cohort; severe alleles are slightly
  depleted and some disease cohorts sit in the exomes.
- The two-allele arithmetic assumes both parents draw from the same pool, which is wrong
  for admixed families and for communities with high consanguinity, in opposite
  directions.
- If a pathogenic variant has not been classified in ClinVar it is invisible here, and
  that under-counting falls hardest on exactly the groups the tool is about.
- Deep intronic and structural variants are mostly absent. The CFTR variant
  3849+10kbC>T, which is on ACMG-23, has no record in this dataset and is scored as
  undetected.
- Real screening is more than a panel: immunoreactive trypsinogen cut-offs, sweat
  chloride, reflex sequencing and repeat testing all change a programme's true
  sensitivity.
- Maximin is one definition of fairness among several, and it can trade total yield for
  a narrower gap (see above).
- gnomAD ancestry groups are genetic ancestry groups inferred from genomes. They are not
  races, they do not map onto census categories, and no individual "is" a group.
- **Spotcheck is a research and teaching tool. It does not diagnose anyone, is not
  medical advice, and says nothing about any individual person.**

## Design and drawings

The site is set in Gloock (headlines), Newsreader (text) and Martian Mono (variant names), all open-licence and self-hosted. The engravings — the storks,
the hand press, the loupe, the bound volumes — are drawn in code for this project:
`app/tools/art/storks.js` builds the flying storks feather by feather in four wing
positions, `app/tools/art/scenes.js` describes the other scenes as tonal shapes, and
`app/tools/art/engraver.js` converts tone into swelling hatch lines the way a wood
engraving does, then prints them to `app/public/art/*.webp`. No stock art and no
third-party illustrations.

## Data and licences

- **gnomAD v4.1.0** joint exome and genome allele counts for eight genes, retrieved
  through the public gnomAD GraphQL API in December 2026. gnomAD data are released for
  free use with no restrictions on re-use; the summary counts used here (908 KB) are
  redistributed in `app/public/data/`.
- **ClinVar**, release 2026-10-11, served by the same API: clinical significance, review
  status and HGVS names. ClinVar is produced by the US National Center for Biotechnology
  Information and is in the public domain.
- **Published panel compositions** (ACMG-23 and the single-variant panels) are variant
  lists quoted from the open-access papers cited below, not datasets.
- Fonts: Gloock, Newsreader and Martian Mono, all SIL Open Font License, self-hosted.
- Spotcheck's own code, drawings and derived data files: MIT, see `LICENSE`.

Coverage in the bundled data: 8 genes, 1,847 pathogenic or likely pathogenic variants
with a gnomAD record, out of 4,803 such ClinVar records (the rest have never been seen
in a population sample) alongside 4,970 variants of uncertain significance.

## Tests

```sh
cd app
npm test     # 15 unit tests of the model (node --test, no browser)
npm run e2e  # 21 browser tests of the real flows against a running server
npm run shots # rewrites docs/*.png
```

Both suites pass against the dev server and the built bundle. See `RUN.md`.

## References

1. McGarry ME, Ren CL, Wu R, Farrell PM, McColley SA. Detection of disease-causing CFTR
   variants in state newborn screening programs. *Pediatric Pulmonology*
   2023;58(2):465–474. doi:10.1002/ppul.26209
2. Chen S, Francioli LC, Goodrich JK, et al. A genomic mutational constraint map using
   variation in 76,156 human genomes. *Nature* 2024;625:92–100.
   doi:10.1038/s41586-023-06045-0
3. Landrum MJ, Lee JM, Benson M, et al. ClinVar: improving access to variant
   interpretations and supporting evidence. *Nucleic Acids Research*
   2018;46(D1):D1062–D1067. doi:10.1093/nar/gkx1153
4. Watson MS, Cutting GR, Desnick RJ, et al. Cystic fibrosis population carrier
   screening: 2004 revision of the ACMG mutation panel. *Genetics in Medicine*
   2004;6(5):387–391. doi:10.1097/01.GIM.0000139506.11694.7C
5. Deignan JL, Astbury C, Cutting GR, et al. CFTR variant testing: a technical standard
   of the ACMG. *Genetics in Medicine* 2023;25(8):100867. doi:10.1016/j.gim.2023.100867
6. Sosnay PR, Siklosi KR, Van Goor F, et al. Defining the disease liability of variants
   in the CFTR gene. *Nature Genetics* 2013;45:1160–1167. doi:10.1038/ng.2745
7. Guo MH, Gregg AR. Estimating yields of prenatal carrier screening and implications
   for design of expanded carrier screening panels. *Genetics in Medicine*
   2020;22(11):1773–1781. doi:10.1038/s41436-020-0876-4
8. Kraft SA, Duenas D, Wilfond BS, Goddard KAB. The evolving landscape of expanded
   carrier screening. *Genetics in Medicine* 2019;21(4):790–797.
   doi:10.1038/s41436-018-0273-4

## Repository

```
app/               static site (Vite, vanilla ES modules, no framework)
  src/model.js     the whole computation: pool, detection, outcomes, optimiser
  src/spots.js     the field of alleles, shared by the front page and the desk
  src/sky.js       the storks: ten in formation, and one small flight per group
  src/paper.js     top bar, coloured page openings and footer
  src/views/       eleven sections
  src/styles/      paper.css (shared), front.css (the sky), tools.css
  public/data/     gnomAD + ClinVar derived files, one per gene
  public/art/      the engravings, printed from tools/art
  tools/art/       the drawing and engraving code
  tests/           unit tests, browser tests, gallery script
research/          the fetch and build scripts that produced public/data, and validation
docs/              gallery images, PRODUCT.md, BUSINESS.md, FIRST_RUN.md
```

See `RUN.md` to run it, `DEVPOST.md` for the submission write-up, `IDEA.md` for the
eight candidate ideas and the prior-art search, and `docs/PRODUCT.md` for the job this
is built around.
