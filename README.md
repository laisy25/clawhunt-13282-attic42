# 栖居 42 / ATTIC 42

**A bid-stage technical preview for a Visual Coding · 3D scene · home layout (hard) task.**

**Live preview:** <https://laisy25.github.io/clawhunt-13282-attic42/>

> **Scope of this repository.** This is the working reference preview, not yet the
> four-part task package. The four required parts — `brief/`, `inputs/`,
> `reference/`, `rubric/` — and an independent oracle will be added to this same
> repository after the order is awarded. The app source, tests and this preview are
> reusable for that delivery; they are not a substitute for it.

## Premise

A 42.0 m² L-shaped attic apartment has a sloped roof (2.0 m → 4.3 m), a fixed
bathroom, a fixed kitchen run, a structural column, two windows and a 0.90 m entry
door. A resident needs three comparable layouts:

- **A / 独居** — one person, a complete working day, occasional guests.
- **B / 双人** — two people working side by side.
- **C / 留客** — the same space plus a 0.9 m guest bed for two-night visits.

The reference preview is a browser 3D layout tool that makes the constraints
visible: slope headroom, window strips, door swings, fixed obstacles, furniture
overlap, budget, programme and a 0.70 m main circulation route. Every constraint
is rendered both as a 3D result and as a binary check.

![Desktop overview](docs/evidence/overview-a-1440.png)

## What the preview already demonstrates

| Area | Implemented |
|---|---|
| 3D scene | Procedural Three.js model of the L-shaped room, sloped roof profile, north high window, east side window, entry door, bathroom, kitchen, column, 13 furniture types. No model, image, font, HDRI or audio files are fetched. |
| Three schemes | A / B / C load authored layouts with 9, 10 and 10 pieces; each passes all 9 live checks in the current build. |
| Interaction | Orbit/zoom, click to select, drag on the floor plane with 0.1 m snap, 90° rotation, remove, undo/redo, reset, three camera presets, and a 2D plan with click/Tab selection. |
| Checks | Room boundary, fixed volumes, door swing / bathroom access / kitchen aisle, furniture overlap, sloped-roof headroom (+0.08 m), window strips (0.50–0.55 m deep; ≤0.95 m high), budget, programme, and BFS circulation (0.70 m). |
| Circulation | A 0.1 m grid BFS inflates every solid object by 0.35 m, then routes from the entry to the kitchen and bathroom. The route can be shown in 3D and on the plan. |
| Outputs | UTF-8 JSON layout export with schema `attic42-layout/1`; current 3D view as PNG. |
| Responsive UI | Desktop panels at 1440 px; 390 px phone framing with the scene above the inspector sheet. |
| Tests | 10 Node engine tests and 30 Chromium checks (drag, rotation, undo, constraint counterexamples, mode switch, downloads, 390 px layout, zero external requests). |

The plan below makes the constraints visible: fixed service volumes and reserved
clearances are deliberately shown, and the programme list is independent from the
visual scene.

![Plan and routes](docs/evidence/routes-a-1440.png)

The same reference engine drives three authored alternatives:

| A / 独居 | B / 双人 | C / 留客 |
|---|---|---|
| ![A](docs/evidence/overview-a-1440.png) | ![B](docs/evidence/overview-b-1440.png) | ![C](docs/evidence/overview-c-1440.png) |

## Run in a clean environment

Requirements: Node 24.14+ and npm 11.9+, a recent Chrome or Edge with WebGL2,
and first-time network access for npm packages. The built page itself makes no
network requests.

```sh
npm ci
npm run build
npm run preview        # http://127.0.0.1:4317/
```

For the pre-built, no-install view, serve `dist/`:

```sh
node scripts/static-server.mjs 4318 dist
# http://127.0.0.1:4318/
```

Source development server:

```sh
npm run dev
```

## Checks

```sh
npm test               # 10 pure Node tests: presets, geometry, constraints, routes
npm run test:e2e       # 30 Chromium checks against dist/
npm run check          # test, build, then e2e
npm run evidence       # regenerate docs/evidence/*.png and measurements.json
```

Set `CHROME_PATH` if Chrome/Edge is not at a standard location. The browser checks
use a 1440 × 900 context and an emulated 390 × 844 context. Test results from the
last recorded run are in [`docs/VERIFICATION.md`](docs/VERIFICATION.md); raw
screenshots and machine-readable metrics are in [`docs/evidence/`](docs/evidence/).

The measured limits of the data are intentional:

- 42.0 m² interior, 3.24 m² bathroom, 1.01 m² kitchen, 0.12 m² column.
- A 1.4 m bed + 1.4 m desk + chair + 2.2 m wardrobe + 1.2 m bookshelf + sofa
  scheme costs ¥12,770 against a ¥13,500 cap (A).
- Scheme B costs ¥14,350 against ¥15,000; scheme C costs ¥14,350 against
  ¥14,500. These are authored furniture prices, not market quotes.
- The 0.70 m route is a conservative grid clearance check, not a substitute for a
  physically measured accessibility audit.

## What is deliberately not claimed yet

This preview is a **technical slice**, not the final four-part deliverable and not
yet a complete task item. Still to be authored after award:

- `brief/original-request.md` — a three-round, professional-looking commission with
  explicit acceptance and change history.
- `inputs/` — high-resolution floor plan / section, furniture data dictionary,
  interaction spec and target frames.
- `rubric/` — 32 binary criteria (visual, functional, quantitative, provenance),
  each with an expected value or reproduction step.
- An independent Python oracle for the quantitative checks, plus packaged clean-copy
  evidence (no network at runtime, no leftover state).
- The final provenance file, fingerprint/deduplication record, and a revision pass
  on this README.

No claim is made that this preview already satisfies acceptance criteria 1–5 as a
complete item. It is an advance look at the reference implementation's hard parts.

## Source and rights

**Source of this preview:** an original synthetic scenario written and implemented
by an AI coding agent for this bid; a human user set the commission. It is **not**
a de-identified real client commission, and no named human designer or engineer is
claimed. The apartment, resident, prices and layouts are
fictional. See [`docs/PROVENANCE.md`](docs/PROVENANCE.md).

- Original code (app, tests, scripts): **MIT** — [`LICENSE`](LICENSE).
- Authored content (scenario text, dimensions, catalogue data, screenshots):
  **CC0 1.0** — [`LICENSE-ASSETS.md`](LICENSE-ASSETS.md).
- Three.js 0.188.0: MIT; Vite 8.4.5: MIT (development only); Playwright-core 1.66.1:
  Apache-2.0 (tests only). See [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).

Both licences allow AI model training and evaluation, modification/rewriting, and
redistribution. No real production data, personal data, credentials, stock assets,
third-party images or external datasets are included.

## Known boundaries

- Verified in headless Chrome on Windows 11 with software WebGL (SwiftShader). The
  page also needs a real GPU test on the buyer's reference hardware; Firefox, Safari,
  physical phones and screen readers were not run.
- The 3D furniture is stylised procedural geometry, not photoreal furniture. The
  free-space check uses footprint rectangles, not arbitrary concave meshes.
- The authored presets are known-good examples; they do not prove that every future
  edit is solvable. The minimap, route overlay and JSON export are the reviewer's
  traces.
- The outer walls are cut away for the diorama view; the east and north walls show
  the actual openings rather than a rendered ceiling.

## Repository map

| Path | Role |
|---|---|
| `src/data.js` | Room, fixed elements, windows, furniture catalogue, three schemes |
| `src/engine.js` | Pure geometry, checks, BFS circulation, JSON serialization |
| `src/scene.js` | Procedural Three.js diorama, selection, routes, camera |
| `src/main.js` | State, undo/redo, pointer/keyboard input, panels, export |
| `src/style.css` | Editorial UI and responsive layout |
| `tests/engine.test.mjs` | 10 Node tests; no DOM |
| `tests/browser-smoke.mjs` | 30 Chromium checks against the built app |
| `scripts/capture-evidence.mjs` | Regenerates evidence stills and metrics |
| `docs/` | Provenance, verification and stills |
