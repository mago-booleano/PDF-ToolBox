# AGENTS.md

Static, client-side PDF toolbox (pt-BR UI). Deployed to GitHub Pages from `main` / repo root — **no build step**. All PDF processing runs in the browser; files are never uploaded.

## Run / verify

- Serve locally (ES modules + service worker require HTTP, `file://` breaks them):
  ```bash
  python -m http.server 8000
  ```
  Open `http://localhost:8000`.
- There are no tests, linter, typechecker, or `package.json`. Verify changes by loading the page and exercising the affected tool in a browser.
- Regenerate PWA icons: `python scripts/generate_icons.py` (needs Pillow from `requirements.txt`).

## Legacy backend — do not extend

`server.py`, `requirements.txt`, `Dockerfile`, and `js/tools/server-tools.js` belong to an abandoned Flask version. The live site does not use them. `.venv/` is only for these leftovers / icon script. Don't add features to the backend; the static `js/` app is the product.

## How the catalog is wired (easy to break)

- `js/catalog.js` is the single source of truth for the tool grid. `catalogGroups` lists `[name, priority]` entries; numbers are assigned by **positional auto-increment across all groups**. Inserting/removing/reordering an entry renumbers every later tool, silently breaking `actions[number]`, `ids[number]`, and function branches keyed by number in `app.js` / `document-tools.js`. Append new tools at the very end of the last group (and update `actions` for the resulting number); inserting anywhere earlier shifts numbers. The static pages under `ferramentas/` and `sitemap.xml` are generated from this catalog: run `node scripts/generate-tool-pages.mjs` after changes.
- `actions[number]` must exist or the tool is skipped: `reader`, `merge`, `split`, `organize`, `rotate`, `watermark`, `images-pdf`, `pdf-images`, `convert`, `compress`, `protect`, `unlock`, `sign`, `document-tool`, `local-edit`, `unsupported`.
- `js/app.js` dispatches by action; `document-tool` and `local-edit` load tool modules dynamically and use per-number field/type tables inside `app.js`. A number not handled by `runDocumentTool`/`processLocalEdit` fails only at click time.
- Main implementations: `js/tools/document-tools.js` (`runDocumentTool`) and `js/tools/local-edit.js` (`processLocalEdit`); smaller single-purpose modules under `js/tools/<category>/`.

## CDN / offline

- Libraries are imported at runtime from jsDelivr with pinned versions (`pdf-lib@1.17.1`, `pdfjs-dist@6.5.438`, `xlsx@0.18.5`). First use of each library needs internet; offline / OCR models download lazily.
- `sw.js` caches a **hardcoded `APP_SHELL` list**. New JS/CSS/icon files must be added there or they will be missing offline. `APP_VERSION` / `CACHE_VERSION` in `sw.js` control the app/cache version (currently `1.0.1` / `1.0.1-2`, also shown in the footer and manifest). Shell CSS/JS in `index.html` use `?v=1.0.1-2`; when changing them, bump the cache version and update the `?v=` refs in `index.html`, `sw.js`, `manifest.webmanifest` and the institutional/tool pages together. `sw.js` uses `skipWaiting()` and `pwa.js` auto-reloads on update, so installs pick up new versions on next launch.
- PWA install/offline needs HTTPS; `localhost` / `127.0.0.1` are accepted. iOS shows Share → Add to Home Screen instructions instead of the native prompt.

## Conventions

- Keep UI copy and tool names/descriptions in Brazilian Portuguese; code identifiers in English.
- User-facing file limit is 50 MB (`MAX_FILE_SIZE` in `js/utils.js`, also enforced in `server.py`). Preserve this check when adding tools.
- Tool numbers are the public contract across `catalog.js`, `app.js`, `document-tools.js`, `local-edit.js`, and (legacy) `server-tools.js`.
- "Unsupported"/disabled tools are intentional (e.g. real redaction, PDF/A, digital signature validation). `README.md` documents which tools are unavailable and the privacy/heuristic limitations — keep it in sync when changing availability.
