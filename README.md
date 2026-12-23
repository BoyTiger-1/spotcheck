# Spotcheck

**Who does your genetic screening panel miss?**

Newborn screening and carrier screening mostly work by testing a fixed list of
variants. Those lists were drawn up where the data was, and the data was mostly
European. Spotcheck measures the consequence from public data: for any panel, in any of
eight recessive-disease genes, it computes how much of the disease it can actually see
in each genetic ancestry group — and then builds a panel of the same size that works for
everyone.

Everything runs in the browser. There is no server, no account and nothing to upload.

![Spotcheck landing page](docs/screens/home-fold-1440.png)

## The finding, in one line

The 23-variant CFTR panel that US laboratories used for two decades covers **87.7%** of
the cystic fibrosis alleles carried by European-ancestry genomes and **5.5%** of those
carried by East Asian-ancestry genomes. Twenty-three variants chosen from the same
public data to lift the worst-served group reach **61.3%** there, and still hold
**79.8%** in European genomes.

## What you can do with it

| Page | What it does |
|---|---|
| Landing | A field of blood spots, one per disease allele, laid out in proportion to real frequencies. Switch panels or drag a size slider and watch which alleles go dark. |
| Panel lab | Load a published panel, add and drop variants, see every ancestry group move. Three read-outs: allele detection, chance of seeing ≥1 variant in an affected newborn, chance of seeing both. Export CSV, save, share by link. |
| Build a panel | Grow a panel one variant at a time by two rules — commonest-first and equity-first — and compare the curves. Shows the "cost of equity": how many variants each method needs before every group clears a floor. |
| Births | Set the ancestry mix of the babies a programme screens and get affected births per 100,000 and how many of them a panel would miss entirely. Printable. |
| Reference data | Why the gap exists: who is actually in gnomAD, and where uncertain classifications pile up. |
| Your panel | Paste your own variant list — HGVS, gnomAD ids or legacy names like `F508del`, `35delG`, `HbS`. Parsed and scored in the page. |
| Saved | Panels kept in this browser, reopenable and shareable. |
| Method | The arithmetic, the validation against an independent registry study, and the limits. |

## The computation

For an ancestry group *p*, the modelled disease allele pool is the sum of allele
frequencies of every variant ClinVar calls pathogenic or likely pathogenic with at least
one review star:

```
q(p) = Σ_v AF(v, p)
```

A panel sees a share of that pool, `d(p) = Σ_{v ∈ panel} AF(v, p) / q(p)`. An affected
newborn carries two disease alleles, so the chance a screen sees at least one is
`1 − (1 − d)²` and the chance it sees both is `d²`. Carrier frequency is `2q(1 − q)` and
affected births are `q²`, both under Hardy–Weinberg within the group.

Panel design is the interesting half. **Commonest-first** adds the variant with the
highest mean frequency across groups, which is how panels have historically grown.
**Equity-first** is a greedy maximin search: at each step it adds the variant that
leaves the worst-served group highest, breaking ties by the sum of log detection rates
(proportional fairness) and then by total detection, followed by two rounds of
exchange moves testing every panel member against every variant not on the panel. An
80-variant frontier over CFTR's 449 modelled variants computes in about 70 ms, so every
curve in the app is recomputed live rather than stored.

Variants that are not single disease-causing alleles are handled explicitly rather than
silently: the CFTR poly-T 5T allele and the adjacent TG tract are never counted, and
variants of varying clinical consequence (R117H, GJB2 V37I and M34T, ACADM c.199T>C and
others) are excluded from the pool by default with a visible switch to include them.
Without that handling the model gives a European CF carrier frequency of about 1 in 8,
which is wrong by a factor of three.

## Does it agree with reality?

The model never sees patient data, so a patient study is a fair test. McGarry et al.
(2023) genotyped 46,729 people with cystic fibrosis in the CF Foundation Patient
Registry and published what each panel detected, by race and ethnicity. Predicting those
sixteen published figures from population allele frequencies alone:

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
- gnomAD ancestry groups are genetic ancestry groups inferred from genomes. They are not
  races, they do not map onto census categories, and no individual "is" a group.
- **Spotcheck is a research and teaching tool. It does not diagnose anyone, is not
  medical advice, and says nothing about any individual person.**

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
- Fonts: Hanken Grotesk and Martian Mono, both SIL Open Font License, self-hosted via
  `@fontsource-variable`.
- Spotcheck's own code and derived data files: MIT, see `LICENSE`.

Coverage in the bundled data: 8 genes, 1,847 pathogenic or likely pathogenic variants
with a gnomAD record, out of 4,803 such ClinVar records (the rest have never been seen
in a population sample) alongside 4,970 variants of uncertain significance.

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
app/            static site (Vite, vanilla ES modules, no framework)
  src/model.js  the whole computation: pool, detection, outcomes, optimiser
  src/spots.js  the blood-spot instrument used on every page
  src/views/    eight routes
  public/data/  gnomAD + ClinVar derived files, one per gene
  tests/        unit tests, browser tests, screenshot script
research/       the fetch and build scripts that produced public/data, and validation
docs/screens/   every page at 1440×900, 1920×1080 and 390×844
```

See `RUN.md` to run it, `DEVPOST.md` for the submission write-up and `IDEA.md` for the
eight candidate ideas and the prior-art search.

## Screens

| Panel lab | Build a panel |
|---|---|
| ![Panel lab](docs/screens/lab-fold-1440.png) | ![Build a panel](docs/screens/design-fold-1440.png) |

| Births | Reference data |
|---|---|
| ![Births](docs/screens/births-fold-1440.png) | ![Reference data](docs/screens/reference-fold-1440.png) |
