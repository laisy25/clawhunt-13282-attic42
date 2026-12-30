# Third-party notices

This preview bundles no stock models, images, fonts, audio, HDRIs, datasets or
external fonts. The runtime bundle contains Three.js. Development-only packages
are not shipped to the browser but are listed for completeness.

| Component | Version | Licence | Used for | Distribution |
|---|---|---|---|---|
| three.js | 0.188.0 | MIT | 3D renderer and add-ons | Bundled in `dist/` |
| Vite | 8.4.5 | MIT | Development server and build | Development only |
| Playwright-core | 1.66.1 | Apache-2.0 | Chromium smoke checks | Test only |
| gh-pages | 6.3.0 | MIT | Publishing `dist/` to the Pages branch | Deployment only |

Three.js copyright and licence text: [`licenses/three-MIT.txt`](licenses/three-MIT.txt).
The package metadata and complete dependency licences are reproducible from
`package-lock.json`.

Everything else in this repository is original work produced for this preview;
see `docs/PROVENANCE.md` and `LICENSE-ASSETS.md`.
