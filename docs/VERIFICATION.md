# Verification record

**Run date:** 2026-12-30 (Asia/Shanghai)  
**Host:** Windows 11, Chrome 159.0.8154.113, Node 24.14.0, npm 11.9.0  
**Browser mode:** headless, SwiftShader WebGL2 (software rasteriser)  
**Build:** Vite 8.4.5 production bundle, 669.24 kB JS / 173.57 kB gzip + 17.04 kB CSS

## Commands

```sh
npm run check
# → npm test: 10 passed
# → npm run build: succeeded
# → npm run test:e2e: 30 passed, 0 failed
npm run evidence
# → docs/evidence/*.png and measurements.json regenerated
```

The run reported:

- **10/10** Node engine tests.
- **30/30** Chromium checks.
- **0** page errors and **0** console errors.
- **0** external requests, **0** failed requests.
- **0** horizontal overflow at 390 × 844.
- All three authored schemes passed **9/9** visible checks.

A post-deploy load of
<https://laisy25.github.io/clawhunt-13282-attic42/> was also checked on the same
date: 9/9 checks, 0 console/page errors, 0 failed requests and 0 cross-origin
requests. That confirms the relative Vite base works under the Pages subpath.

## Quantitative observations

These are the values in `docs/evidence/measurements.json` after the last
capture. They are outputs of the app's own evaluator, not claims about a
commercial installation.

| Scheme | Passed | Budget / cap (CNY) | Storage | Route length |
|---|---|---:|---:|---:|
| A / 独居 | 9/9 | 12,770 / 13,500 | 1,265 L | 12.7 m |
| B / 双人 | 9/9 | 14,350 / 15,000 | 1,280 L | 12.7 m |
| C / 留客 | 9/9 | 14,350 / 14,500 | 1,525 L | 12.7 m |

The route length is the sum of the two BFS paths from the entry anchor to the
kitchen and bathroom anchors at 0.1 m resolution. It is not an architectural
travel-distance estimate; it is a deterministic connectivity witness.

## Functional coverage in the browser run

The Chromium checks exercise:

1. WebGL canvas presence, ready time (4.70 s in the last software-rendered run;
   4.0–4.7 s across the recorded runs) and initial A scheme.
2. B / C / A mode switching and the three scheme budgets.
3. A real pointer drag of a projected desk, followed by undo.
4. `R` rotation and `Ctrl+Z` restore.
5. A deliberate tall-wardrobe placement against the low roof edge (roof check
   fails), then reset.
6. A deliberate coffee-table placement inside the entry door swing (reserved
   check fails), then reset.
7. Route overlay on/off, window camera preset.
8. JSON export (schema, item count, summary) and PNG export (real non-trivial
   PNG bytes).
9. 390 × 844 mobile layout: no horizontal overflow, scene alive, inspector sheet
   in the lower viewport, tab switch to B, no JS errors.
10. No external requests and no failed requests.

## What is not verified

- Firefox, Safari, a physical phone, a screen reader, and a real GPU were not
  tested. The measured ready time is a software-WebGL observation, not a
  performance guarantee on the buyer's hardware.
- The 3D geometry uses rectangular footprints and approximate clearance zones.
  It is a task/reference, not a building-code compliance engine.
- Long-soak stability, multi-user editing and VR/AR are outside the preview.
- Independent human visual review has not yet been performed. The screenshots
  and metrics are the author's own evidence.
- The complete four-part package and independent Python oracle described in the
  README are planned post-award work, not part of this run.

## Evidence files

| File | What it shows |
|---|---|
| `evidence/overview-a-1440.png` | A scheme, 1440 × 900 |
| `evidence/routes-a-1440.png` | A scheme with the 0.70 m route overlay |
| `evidence/overview-b-1440.png` | B scheme, 1440 × 900 |
| `evidence/overview-c-1440.png` | C scheme, 1440 × 900 |
| `evidence/overview-a-390.png` | A scheme, 390 × 844 |
| `evidence/measurements.json` | Machine-readable state, metrics and scene counters |
