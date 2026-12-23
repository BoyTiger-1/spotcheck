# Choosing what to build

Written before any app code. Eight candidates, judged against what the two hackathons
actually score: scientific accuracy 30%, innovation 25%, potential impact 20%,
execution 15%, presentation 10%.

## Candidates

**1. Panel blind-spot auditor (chosen).** Measure, from real population allele
frequencies, how much of a recessive disease a given screening panel can see in each
genetic ancestry group — then design a panel that works for everyone.
*For:* a real, documented failure with published evidence; a non-trivial optimisation
problem underneath; validates against an independent study; nobody needs to upload
anything. *Against:* needs careful language about ancestry and race, and the data
pipeline has to be right or the whole thing is wrong.

**2. Carrier-couple risk explorer.** Both partners enter ancestry, tool returns
residual risk after a negative screen. *Rejected:* edges into personal medical advice,
and residual-risk calculators already exist at most clinical laboratories.

**3. Interactive polygenic score portability demo.** Show how a PGS trained on
European data loses accuracy elsewhere. *Rejected:* the honest version needs individual
genotypes and effect sizes under restrictive licences; the dishonest version is a
simulation pretending to be data. Prior art is also thick (PGS Catalog has
portability figures; several papers ship notebooks).

**4. Variant-of-uncertain-significance tracker.** Chart how VUS reclassification
differs by ancestry over ClinVar releases. *Rejected as the main idea, kept as a page:*
needs many archived ClinVar releases to be interesting; one release gives a snapshot,
which is now the "Reference data" page here.

**5. Evolutionary simulator of allele frequency under drift and selection.**
*Rejected:* beautiful but it is a textbook demo; no real data, no real user, and
every genetics hackathon has three of them.

**6. Newborn screening programme comparator by US state.** *Rejected:* state panel
compositions are not published as machine-readable lists; reproducing them would mean
guessing, and guessing a state's panel then publishing a verdict on it is not honest.

**7. CRISPR guide designer.** *Rejected:* dense prior art (CHOPCHOP, CRISPOR,
Benchling), and nothing a student adds in two days improves on it.

**8. Pharmacogenomics star-allele explainer.** *Rejected:* overlaps heavily with
PharmGKB and CPIC tools, and the interesting part is also an ancestry-coverage problem,
which is candidate 1 with a worse dataset.

## Why candidate 1

The failure is documented and quantified. McGarry et al. (2023) genotyped 46,729
people with cystic fibrosis in the CF Foundation Patient Registry and found that the
panels US newborn screening programmes use detect at least one variant in 95.3% of
White non-Hispanic patients and 56.2% of Asian patients; 3.8% of people with CF had a
false-negative newborn screen, and Black, Hispanic and mixed-race people were
over-represented among them.

Nobody can see *why* without reading the paper. The reason is arithmetic over public
allele frequencies, and that arithmetic can run in a browser in milliseconds. Making it
touchable turns a statistic into something a person can argue with: drop a variant, add
another, watch a whole ancestry group go dark.

It also has a second half that the literature mostly treats as a research question and
not a tool: if panel size is a budget, which variants should be on it? Choosing the
commonest alleles is one answer. Maximising the worst-served group is another, and it
is computable. The difference between those two answers is the product.

## Prior art check (web searches, 22 Dec 2026)

- **Research exists, tools do not.** Guo & Gregg (2020) estimate carrier-screening
  yields across ancestries and publish code at `github.com/mhguo1/ECS`; a 2025 gnomAD
  v4.1 study models carrier frequencies for 2,987 genes; Gruzin et al. model panel size
  against ancestry. All are papers and scripts. No interactive tool surfaced.
- **gnomAD's own browser** shows per-variant frequencies by ancestry group, but has no
  concept of a panel, no detection arithmetic and no optimiser.
- **Devpost:** searches for ancestry bias, panel design and newborn screening equity
  returned no comparable project. Related hackathon work is dominated by
  disease-prediction chatbots and DNA-sequence visualisers.
- **Commercial carrier screening** (Myriad, Invitae and similar) publishes detection
  rates by ethnicity in marketing material, but the panel contents are proprietary and
  there is no way to test an alternative.

Closest thing to this idea found anywhere: the "ALLGRPMAX" ranking in a Virtus Genetics
dataset, which ranks genes by their highest carrier rate across ancestry groups. That is
one number per gene. Spotcheck operates per variant, per panel, with an optimiser and a
validation against a patient registry.

## Who benefits

State newborn screening programmes (every US baby is screened — about 3.6 million
births a year), carrier screening laboratories, genetic counsellors explaining to a
family why a negative screen is less reassuring for them, and the students and public
health people who have to understand why a 2001 variant list still shapes who gets
diagnosed in 2026.

## Scope decided before building

Eight recessive genes on real screening panels (CFTR, HBB, PAH, GJB2, ACADM, GALT,
ATP7B, BTD). Eight routes: landing, panel lab, panel builder, births, reference data,
your own panel, saved work, method. Static site, everything in the browser, no account,
no upload.
