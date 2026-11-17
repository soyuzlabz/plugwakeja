# Plug wa Keja – House Hunting Kenya

Plugging Kenyans into better homes. By Soyuz Developers.

- Cloudflare Worker (`src/worker.js`) with one Durable Object SQLite database (`src/db.js`).
- Pages are rendered on the server; `public/` holds CSS, JS and icons.
- Every push to `main` deploys automatically.
- Admin: sign up, then open `/admin/claim` once with the admin key (kept outside the repo).
