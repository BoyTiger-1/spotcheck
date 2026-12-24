# Spotcheck as a product — an honest page

Everything below that is not a cited fact is marked **(guess)**. No one has paid for
this, no one has piloted it, and there are no users to report.

## Who would pay

1. **Carrier-screening and newborn-screening laboratories.** They publish detection
   rates by ethnicity in marketing material and are asked about equity by customers and
   payers. A tool that tests a panel against public data before a panel revision is
   cheap compared with the assay work. **(guess: the most likely first buyer)**
2. **State newborn screening programmes and their advisory committees.** Public bodies
   that periodically review second-tier panels. Usually procurement-heavy and slow.
   **(guess)**
3. **Teaching programmes** — genetic counselling, public-health genomics, medical
   genetics courses. They need a classroom instrument that is correct and free of
   patient data. **(guess: smallest budget, fastest adoption)**

## Why they would pay rather than use the free site

The site stays free and open. A paid version would sell the things an institution
cannot do with a public static page **(all guesses)**:

- more genes, refreshed against each new gnomAD and ClinVar release, with a dated
  record of what changed between releases;
- a private deployment so an internal panel list never leaves the network, even though
  the public version already computes in the browser;
- sign-off artefacts: versioned briefings, an audit trail, export into committee papers;
- admixture-aware arithmetic and programme-specific birth mixes from the programme's own
  denominators.

## Rough price idea **(guess)**

| Tier | Who | Price | Why plausible |
|---|---|---|---|
| Public site | anyone | free | it is a static page; hosting is a rounding error |
| Teaching licence | a course or department | ~$300–600 a year | similar to a small classroom data tool |
| Laboratory / programme | one lab or state programme | ~$6,000–15,000 a year | less than a few days of a curation scientist's time |

These numbers are reasoning from effort saved, not from any quote, pilot or market
study. Treat them as a starting point for a conversation, not a price list.

## How it would reach people

Publish the method and the validation as a short preprint or a conference abstract
(ACMG, ASHG, APHL newborn-screening meetings) — the credibility of this product is the
validation, so the paper is the marketing. Open code and a free public site to make
sharing a link the normal way a counsellor explains the problem to a colleague. **(guess)**

## Biggest risks

1. **Honesty risk, and it is the real one.** A tool that outputs "your panel misses X%"
   can be quoted without its limits. gnomAD is a population reference, unclassified
   variants are invisible, and admixture breaks the two-allele arithmetic. Mitigation:
   the limits travel inside every exported artefact, and the briefing says in print that
   it is not a clinical recommendation. This risk never goes away.
2. **A panel is not a programme.** Real sensitivity depends on IRT cut-offs, reflex
   sequencing and repeat testing. A buyer could reasonably say the model answers a
   smaller question than the one they have.
3. **Sequencing may overtake panels.** Several programmes are moving to reflex
   sequencing, which changes the question from "which variants" to "when do you stop
   testing". The method generalises, but the product framing would have to change.
4. **No moat.** The core arithmetic is a few dozen lines. What is defensible is the curation, the
   validation and the interface — which is to say, it competes on care, not on secrecy.
5. **Institutional buyers are slow.** A free site with no account is easy to adopt and
   hard to monetise; the gap between use and revenue could be years. **(guess)**
