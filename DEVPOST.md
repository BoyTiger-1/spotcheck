# Spotcheck

**Tagline:** Genetic screening panels find far less disease in some ancestry groups than
others. Spotcheck measures the gap from public data — and builds a panel that closes it.

## Inspiration

Almost every baby born in the United States gets a heel-prick blood test in their first
days, and for cystic fibrosis the second stage of that test is usually a fixed list of
DNA variants. I assumed a list like that was a list of "the variants that cause the
disease". Reading McGarry et al. (2023) broke that assumption. They genotyped 46,729
people with cystic fibrosis in the CF Foundation Patient Registry and compared the
panels that state programmes actually use. Detection of at least one variant was 95.3%
in White non-Hispanic patients and 56.2% in Asian patients. Overall, 3.8% of people with
CF had a false-negative newborn screen, and Black, Hispanic and mixed-race people were
over-represented among them.

The panel is not a list of variants that cause the disease. It is a list of variants
that happened to be common in the people who had been sequenced when the list was
written — in the CFTR case, in 2001. The reason is just arithmetic over allele
frequencies, and allele frequencies are public. That is a thing you can make someone
feel in ten seconds instead of asking them to read a paper.

## What it does

Spotcheck takes any panel of variants, in any of eight recessive-disease genes, and
computes what it can actually see in each genetic ancestry group.

The landing page is the instrument, not a picture of it. A field of dried blood spots
fills the screen; each spot is one disease-causing allele, laid out in proportion to how
often it really occurs in that group. Lit spots are the ones the panel finds. Load the
ACMG-23 panel and the East Asian column stays almost entirely dark: 5.5% of the alleles
there, against 87.7% in European-ancestry genomes.

Then it lets you fix it. Seven more pages:

- **Panel lab** — load a published panel, click variants on and off, watch every
  ancestry group move. Three read-outs: allele detection, the chance a screen sees at
  least one variant in an affected newborn (the result programmes act on), and the
  chance it sees both. It also ranks what to add next for whichever group is currently
  worst served.
- **Build a panel** — grow a panel one variant at a time by two rules, commonest-first
  and equity-first, and compare the curves. It reports the cost of equity: 64 variants
  to get every ancestry group above 80% allele detection if you choose for the floor,
  80 variants if you add the commonest alleles first.
- **Births** — set the ancestry mix of babies a programme screens and the detection
  rates become counts: affected newborns per 100,000, and how many of them would have a
  screen that finds nothing.
- **Reference data** — why the gap exists. 73% of the chromosomes in the reference
  database behind every panel come from European-ancestry genomes; the Middle Eastern
  group is 0.4%.
- **Your panel** — paste the list your laboratory, state programme or class uses.
  HGVS, gnomAD ids and legacy names like `F508del`, `35delG` and `HbS` all parse. It is
  read in the page; there is no server to send it to.
- **Saved** and **Method** — panels kept in the browser, and the full arithmetic,
  validation and limits.

The headline result: 23 variants chosen from the same public data to lift the
worst-served group reach 61.3% there, against ACMG-23's 5.5%, while European-ancestry
detection falls only from 87.7% to 79.8%.

Spotcheck is a research and teaching tool. It does not diagnose anyone, it is not
medical advice, and it says nothing about any individual person.

## How we built it

A static site: Vite, vanilla ES modules, no framework, hash routing, everything
client-side so it hosts anywhere.

The data came from the public gnomAD GraphQL API: joint exome-plus-genome allele counts
per genetic ancestry group for eight genes on real screening panels (CFTR, HBB, PAH,
GJB2, ACADM, GALT, ATP7B, BTD), joined to the ClinVar classifications the same API
serves. After filtering to pathogenic and likely pathogenic records with at least one
review star and a gnomAD observation, that is 1,847 variants in 908 KB of JSON shipped
with the app.

`src/model.js` is the whole computation and has no DOM in it, so the unit tests run it
directly. Summed pathogenic allele frequency per group gives the disease allele pool; a
panel's share of that pool is its detection rate; two independent alleles give the
newborn probabilities; Hardy–Weinberg within a group gives carrier frequency and birth
rates.

The panel optimiser is the part I am least likely to forget. Choosing *k* variants to
maximise the worst-served group is a combinatorial problem, so it runs a greedy maximin
search — at each step take the variant that leaves the minimum highest, breaking ties
by the sum of log detection rates and then by total detection — followed by two rounds
of exchange moves that test every panel member against every variant not on the panel.
An 80-point frontier over CFTR's 449 modelled variants takes about 70 ms, which is why
every curve is recomputed live instead of precomputed.

The blood-spot field is a canvas instrument shared by every page, so an inner page still
looks like the same product. Each spot is a deterministic quantile of the real frequency
distribution rather than a random draw, so the picture is reproducible and honest.

Fifteen unit tests pin the arithmetic (including a hand-checkable toy gene) and eleven
Playwright tests drive the real flows in a headless browser: the slider changing the
read-out, clicking a variant row, switching gene, saving and reopening a panel from a
share link, parsing a pasted list, changing the births mix, keyboard order and no
horizontal overflow at 390 px.

## Challenges we ran into

**The first version of the model was wrong by a factor of three.** Summing every
"pathogenic" ClinVar record for CFTR gave a European carrier frequency near 1 in 8
instead of 1 in 25. The cause was two intronic tract-length variants — the poly-T 5T
allele and the adjacent TG tract — which are frequent and are not CF-causing alleles on
their own. Fixing it meant reading CFTR2 and the ACMG technical standard, curating the
variants of varying clinical consequence by hand, and putting the decision in the
interface as a switch rather than hiding it. After that the model gives 1 in 25.6.

**Ancestry is not race, and the tool had to say so without hand-waving.** gnomAD groups
are inferred from genomes; the registry study reports US census race and ethnicity
categories. Lining them up at all is a modelling choice, and I had to state the mapping,
show it on the method page and let the disagreement speak: the registry's "Asian,
non-Hispanic" group is predicted well by South Asian ancestry and badly by East Asian
ancestry, because one label covers allele pools that barely overlap.

**Making the maximin optimiser behave.** Pure greedy maximin stalls early, because at
small panel sizes several groups sit at zero and every candidate ties. Adding
proportional fairness as the tie-break, and then exchange moves, fixed it. A unit test
on a five-variant toy gene checks the optimiser picks the variant I can verify by hand.

**Density on a phone.** A page built around a wide field of spots and several tables
wanted to overflow at 390 px in half a dozen different ways. The browser test that
measures document overflow on every route found all of them.

## Accomplishments that we're proud of

The validation. The model never sees patient data, so I used it to predict the sixteen
detection figures McGarry et al. published from a patient registry. Mean absolute error
is 5.4 percentage points, 15 of 16 predictions are within 10 points, and the largest
single error is 12.1 points. Two independent checks agree too: European CF carrier
frequency comes out at 1 in 25.6 against a textbook 1 in 25, and sickle trait at 13% in
African-ancestry genomes against under 1% in European-ancestry genomes.

That a student project can take two public datasets and reproduce the equity gap a
registry study measured — then go one step further and show what a better panel of the
same size looks like — is the part I did not expect to work.

I am also proud that it is a finished product rather than a demo: eight routes, your own
data, saved work, share links, CSV export, a printable page, empty and error states, and
a method page that lists what the tool cannot tell you.

## What we learned

That "the test was negative" carries different amounts of information for different
people, and that this is a design decision somebody made, not a fact of nature.

Concretely: how panel composition translates into detection by way of allele frequency;
why Hardy–Weinberg makes the two-allele case so much harsher than the one-allele case
(a group at 50% allele detection has a 75% chance of one variant but only 25% of both);
why ClinVar review status matters more than I expected, since an unclassified variant is
invisible to a frequency-ranked panel and unclassified variants are not evenly spread;
and how to write about ancestry carefully — populations are not races, admixture breaks
the arithmetic, and a carrier frequency says nothing about a person.

On the engineering side: that a model worth trusting is one you can test against
something you did not build, and that putting the modelling switches in the interface is
better than burying them in a script.

## What's next

Archived ClinVar releases, to show how fast variants get reclassified in each ancestry
group rather than a single snapshot. Admixture-aware arithmetic, so a mixed-ancestry
family is not forced into one column. More genes — the method is general and the
pipeline is a script, so the limit is review time, not code. And a mode built around
what several programmes now actually do: panel first, then reflex sequencing, which
changes the question from "which variants" to "when do you stop testing".

## Built with

javascript, vite, html5, css3, canvas, svg, gnomad-graphql-api, clinvar, playwright, node.js, hanken-grotesk, martian-mono, github-pages

## AI tools used

Claude (Anthropic) was used throughout this project, through Claude Code: for the
literature and prior-art search, for writing the data pipeline, the model, the interface
and the tests, and for drafting this write-up. The idea, the scope, the choice of
validation target and every claim in this document were reviewed and checked against the
cited sources. All numbers quoted here are computed by the code in this repository from
the cited public datasets, or quoted directly from the cited papers.

## References

1. McGarry ME, Ren CL, Wu R, Farrell PM, McColley SA. Detection of disease-causing CFTR
   variants in state newborn screening programs. *Pediatric Pulmonology*
   2023;58(2):465–474. doi:10.1002/ppul.26209
2. Chen S, Francioli LC, Goodrich JK, et al. A genomic mutational constraint map using
   variation in 76,156 human genomes. *Nature* 2024;625:92–100.
   doi:10.1038/s41586-023-06045-0 (gnomAD v4)
3. Landrum MJ, Lee JM, Benson M, et al. ClinVar: improving access to variant
   interpretations and supporting evidence. *Nucleic Acids Research*
   2018;46(D1):D1062–D1067. doi:10.1093/nar/gkx1153
4. Watson MS, Cutting GR, Desnick RJ, et al. Cystic fibrosis population carrier
   screening: 2004 revision of the American College of Medical Genetics mutation panel.
   *Genetics in Medicine* 2004;6(5):387–391. doi:10.1097/01.GIM.0000139506.11694.7C
5. Deignan JL, Astbury C, Cutting GR, et al. CFTR variant testing: a technical standard
   of the American College of Medical Genetics and Genomics. *Genetics in Medicine*
   2023;25(8):100867. doi:10.1016/j.gim.2023.100867
6. Sosnay PR, Siklosi KR, Van Goor F, et al. Defining the disease liability of variants
   in the cystic fibrosis transmembrane conductance regulator gene. *Nature Genetics*
   2013;45:1160–1167. doi:10.1038/ng.2745 (CFTR2)
7. Guo MH, Gregg AR. Estimating yields of prenatal carrier screening and implications
   for design of expanded carrier screening panels. *Genetics in Medicine*
   2020;22(11):1773–1781. doi:10.1038/s41436-020-0876-4
8. Kraft SA, Duenas D, Wilfond BS, Goddard KAB. The evolving landscape of expanded
   carrier screening: challenges and opportunities. *Genetics in Medicine*
   2019;21(4):790–797. doi:10.1038/s41436-018-0273-4

Data: gnomAD v4.1.0 (free use, no restrictions on re-use) and ClinVar release
2026-10-11 (US public domain). Fonts: Hanken Grotesk and Martian Mono, SIL Open Font
License. Project code: MIT.
