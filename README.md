# Videographer Portfolio

A Vite + React portfolio with a private Studio Admin, Express API, SQLite data, YouTube-only projects, and image-only uploads.

All three phases are implemented: API and Studio Admin, dedicated public pages and dynamic SEO, plus settings-driven backgrounds and motion. Work is intentionally kept on `/portfolio` rather than repeated as a grid on the home page.

## Requirements

- Node.js 20 or newer
- A persistent writable disk in production for `data/` and `uploads/`

## Setup

```bash
npm install
cp .env.example .env
npm run seed
npm run create-admin
npm run dev
```

Open `http://localhost:5173/studio-admin`. The Vite development server proxies API and upload requests to Express on port 3001.

`npm run create-admin` creates or replaces the password for an email and invalidates its existing sessions. Passwords must contain at least 12 characters.

## Commands

- `npm run dev` — start the API and Vite together
- `npm run seed` — add three clearly marked demo projects and two demo posts; safe to rerun
- `npm run create-admin` — create or update the administrator
- `npm test` — run API, security, YouTube, and upload tests
- `npm run build` — create the production frontend
- `npm start` — serve the API, uploads, and built frontend

## Production

Set `NODE_ENV=production`, `APP_ORIGIN` to the exact public origin, and `DATABASE_PATH` to a persistent location. Build first, then start:

```bash
npm run build
npm start
```

For a reverse proxy, set `TRUST_PROXY=1` and terminate HTTPS before Node. Session cookies become `Secure` in production. Back up the SQLite database and uploads directory together.

## API notes

- Project forms accept YouTube watch, `youtu.be`, Shorts, and embed links. The server stores only the extracted video ID.
- Uploads accept genuine JPEG, PNG, and WebP files up to 10 MB, remove metadata, and produce optimized WebP files.
- Authenticated writes require the session CSRF token and an allowed request origin.
- API success responses use `{ "data": ... }`; failures use `{ "error": { "code", "message", "fields" } }`.

## Public site and SEO

The public routes are `/`, `/about`, `/portfolio`, `/portfolio/:slug`, `/blog`, `/blog/:slug`, and `/contact`. Project videos use thumbnail-first `youtube-nocookie.com` embeds and do not load an iframe until the visitor presses Play.

Express injects crawler-visible metadata for project and post detail routes. `/sitemap.xml` is generated from SQLite, while `/robots.txt` excludes Studio Admin. Set `PUBLIC_URL` in production so canonical, Open Graph, sitemap, and robots URLs use the final domain.

## Motion and backgrounds

Site Settings controls gradient or collage backgrounds and the global animation toggle. Collage mode uses uploaded images, CSS shapes, and film grain. Scroll reveals, count-up stats, route fades, link/card interactions, hidden-tab pausing, mobile simplification, and `prefers-reduced-motion` fallbacks are built in without an animation library.

## Data safety

Deleting a project, post, or replacing an image does not delete files from `uploads/`. This avoids accidental removal of shared media; unused files can be cleaned manually after checking references.
