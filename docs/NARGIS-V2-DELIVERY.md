# NARGIS V2 — React/Vite foundation checkpoint

Base: `906139790898c00a4da0116eb4f3f218e2a6f22a` on `work/nargis-reference-ui`.

## Delivered in this checkpoint

- Three independent Vite entry pages and app manifests: resident, business, and control.
- React 19 app shell; role-specific Arabic branding, splash transition, header and navigation.
- Distinct SVG logo/icon/maskable/splash assets built around the Nargis flower and the approved home/store/shield motifs.
- Role manifests now include 192×192 and 512×512 raster PWA icons alongside the SVGs.
- The React shell exposes a per-app install button when the browser fires `beforeinstallprompt` and hides it after installation.
- Vibrant V2 tokens and responsive styles; six main discovery shortcuts, an offers entry, and SVG category glyphs.
- Role routing now runs after the existing route/presentation layers. The React host suppresses the earlier default route call to avoid the duplicated startup read it would otherwise cause.
- The service-worker cache revision is derived from every public build file, including stable-name SVG, PNG, and legacy assets. Navigation fallback serves the correct role entry; private API responses are never cached.
- Free GitHub Actions workflow builds all three entry points, checks source syntax and role manifests, and runs the existing unit suite.

## Verification evidence

- `npm run build`: passed for the three Vite entries.
- `npm test`: 83/83 passed.
- `node --check` across generated JavaScript: passed.
- `npm audit --audit-level=high`: zero vulnerabilities reported.
- `git diff --check`: passed.
- An external build directory was produced with `scripts/build-n29-apps.py`.
- PNG app icons verified at 192×192 and 512×512; CI checks each manifest icon and verifies the generated shell-cache digest.

## Scope and release state

- No database query/write, migration, authentication setting, production deployment, legacy-site change, or paid resource was used. Seven already-applied migrations were left untouched.
- The role route handlers and existing data operations remain classic JavaScript modules under a React/Vite shell. This is an incremental migration, not a claim that each route has already become a React component.
- Source tests and build checks do not establish real sign-in, role isolation in the hosted browser, PWA installation, offline reload, three-app business-to-control acceptance, or visual comparison to the supplied reference.
- The current generated design uses the two approved editorial illustrations plus SVG category glyphs. The requested full multi-category professional image library is not complete.
- No V2 deployment is included in this checkpoint. The existing development preview was read-only checked and remains unchanged; production and the seven applied migrations are unchanged.
- Completion percentages are not recalculated until browser and integrated operational evidence exists.
