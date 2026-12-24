# Who Spotcheck is for, and what their week looks like

> The person below is a **role sketch**, not a real person and not anyone who has
> tested this. It describes the job the product is built around. No user research
> was carried out; nothing here should be read as evidence that anyone has used it.

## The role

**A screening programme analyst** — the person in a state newborn screening
programme, a hospital laboratory or a public-health school who has to answer
questions about what the programme's second-tier variant panel actually detects.
In a carrier-screening laboratory the same job sits with a variant curation lead;
in a classroom it sits with whoever teaches screening policy.

What they are responsible for, in their own terms:

- "Our cystic fibrosis panel is the 2001 list with a couple of additions. Is that
  still defensible?"
- "The health-equity committee asked whether our programme performs differently by
  race. What can I say that is true?"
- "If we can afford five more variants, which five?"
- "A family was told their screen was negative and the child was later diagnosed.
  Was that panel composition, or something else?"

## What they use today

Three things, none of which answer the question together:

1. **The gnomAD browser.** Per-variant allele frequencies by ancestry group. It has
   no concept of a panel, so a 23-variant list means 23 separate lookups and a
   spreadsheet.
2. **Published papers.** McGarry et al. (2023) measured detection by race in a
   patient registry; Guo & Gregg (2020) modelled carrier-screening yields. Both are
   fixed analyses of fixed panels. Neither lets you ask about *your* panel.
3. **Their own spreadsheet.** Which is where the arithmetic usually ends up, is not
   reviewed by anyone, and quietly includes the CFTR poly-T tract because nobody
   told it not to.

## Their week, and where Spotcheck sits in it

| When | What happens | Section used |
|---|---|---|
| Monday, a question lands | "How does our panel do by ancestry?" | **Set up my programme** — three questions produce the first honest number in about half a minute |
| Monday afternoon | Load the real list, see every group, see what the same budget could reach | **Pick the variants** |
| Tuesday | Test the counter-argument: is the fairer panel a loss for anyone? | **Build a fairer panel**, **Compare two panels** |
| Wednesday | Translate percentages into the programme's own births | **Babies missed each year** |
| Thursday | Write it up for the medical director | **Print and hand over** — printable briefing and a letter |
| Friday | File it, with the method and limits attached | **My saved work**, **How the maths works** |
| Next month | Come back, reopen the saved panel, change one thing | **My saved work** → **Pick the variants** |

## The journey, end to end

1. **Arrive.** The front page is already running a real panel on real data. No sign-up,
   no upload, no empty state.
2. **Set up.** Three questions — which disease, whose babies, what budget — and every
   other page is about that programme. Answers live in the browser only.
3. **Do the work.** Add and drop variants on the panel desk; the ranked "what to add
   next" list is computed for whichever ancestry group is currently worst served.
4. **Test the alternative.** The composing room grows panels under two rules and
   reports the cost of equity; side by side prints the difference group by group.
5. **Make it concrete.** The babies page turns detection rates into children a year
   for the programme's own ancestry mix.
6. **Hand it over.** Your edition writes a one-page briefing and a plain-text letter,
   both printable, both carrying the limits with them.
7. **Come back.** Back issues keeps saved panels, what each reached, and a dated record
   of what was done, with a "pick it up" link on the front page.

## Why they would switch from a spreadsheet

- The modelling decisions that break a spreadsheet — tract-length variants, variants of
  varying clinical consequence, ClinVar review stars — are switches in the interface
  with the reason written next to them, not silent assumptions.
- It is checked against something it did not build: sixteen published figures from a
  46,729-person patient registry, mean absolute error 5.4 points.
- It produces the artefact the week actually needs (a briefing someone else can read),
  not just a number.
- It never asks for patient data, so there is nothing to clear with a privacy office.

## What it deliberately does not do

No individual risk, no uploads of anyone's genotype, no clinical recommendation, no
account, no server. It is a desk instrument for population-level panel policy, and it
says so on every page that produces an output.
