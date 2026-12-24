# Running Spotcheck

Static site. Node 20 or newer; no database, no API keys, no network access at runtime.

## Develop

```sh
cd app
npm install
npm run dev
```

Open **http://localhost:5133/** — the dev server is fixed to that port.

## Build and preview the production bundle

```sh
cd app
npm run build      # writes app/dist, relative paths, ready for GitHub Pages
npm run preview    # serves dist on http://localhost:5133/
```

If port 5133 is taken, pass another: `npm run preview -- --port 5188`, and point the
tests at it with `BASE=http://localhost:5188`.

`vite.config.js` sets `base: './'`, so `dist/` works from any sub-path. For GitHub
Pages, publish the contents of `app/dist`.

## Tests

```sh
cd app
npm test           # 15 unit tests of the model (node --test, no browser)
npm run e2e        # 21 browser tests; needs the dev or preview server running
                   # (both the dev server and the built bundle pass all 21)
npm run shots      # rewrites the gallery in docs/ at 1440x900 and 390x844
```

`npm run e2e` and `npm run shots` drive headless Chromium from the local Playwright
cache. Override the binary with `CHROME=/path/to/chrome-headless-shell` and the target
with `BASE=http://localhost:5133`.

## Rebuilding the data (optional)

The app ships with the derived data it needs, so this is only for refreshing it.

```sh
cd research
python3 -I fetch.py CFTR HBB PAH GJB2 ACADM GALT ATP7B BTD   # public gnomAD GraphQL API
python3 -I build2.py                                          # writes app/public/data/*.json
python3 -I validate.py                                        # prints the registry comparison
```

`fetch.py` is the only step that touches the network. `build2.py` holds the curated list
of tract-length and varying-consequence variants, with the reason for each.

## Rebuilding the drawings (optional)

```sh
cd app
node tools/art/print.mjs            # all scenes → public/art/*.webp
node tools/art/print.mjs chimney    # one scene
```

`tools/art/scenes.js` holds the drawings as tonal shapes; `tools/art/engraver.js` turns
tone into hatch lines. It runs in the same headless Chromium the tests use. Only the
seven cuts the site actually uses are kept in `public/art`; the file describes a few
more (a town at dawn, a marsh, a night sky) that print on demand.

## Demo path for a video or a judge

1. `#/` — press **The same number, chosen for everyone**, then drag the budget slider.
2. `#/start` — three questions; finish on the briefing.
3. `#/lab` — switch to *Affected newborn, ≥1 variant*, click a row in the variant table.
4. `#/design` — drag the panel size slider; read the cost-of-equity figures.
5. `#/births` — press **A diverse city**, then **Mostly European ancestry**, and read
   the line about the trade-off.
6. `#/compare` — ACMG-23 against 23 chosen for the floor.
7. `#/edition` — the briefing and the letter.
8. `#/method` — the predicted-against-observed chart.
