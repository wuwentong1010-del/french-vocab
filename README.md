# Mots · 法语单词

Personal French vocabulary PWA (iPhone / iPad / Mac). Static site on GitHub Pages, progress synced with Supabase.

- `index.html`, `app.css`, `app.js`, `sw.js` — the app (no build step)
- `data/` — word book built from the 4 CSVs by `tools/build_data.py` (conjugations via verbecc)
- `supabase.sql` — tables + RLS for progress sync
- `tools/e2e.py` — Playwright click-through test
