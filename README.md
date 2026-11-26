# Videographer Portfolio

A Vite + React portfolio with a private Studio Admin, Express API, video and image projects, and image-only uploads. Local development uses SQLite and the local filesystem; Netlify production uses Netlify Database and Netlify Blobs.

All three phases are implemented: API and Studio Admin, dedicated public pages and dynamic SEO, plus settings-driven backgrounds and motion. Work is intentionally kept on `/portfolio` rather than repeated as a grid on the home page.

## Requirements

- Node.js 20 or newer locally
- Node.js 24 on Netlify Server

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

## Netlify deployment

The repository contains `netlify.toml`, a Netlify Server entry point, and a production database migration. Import the repository in Netlify; the build command and publish directory are already configured.

In **Project configuration → Environment variables**, add:

```text
APP_ORIGIN=https://your-site.netlify.app
PUBLIC_URL=https://your-site.netlify.app
ADMIN_EMAIL=you@example.com
ADMIN_PASSWORD=use-a-unique-password-with-12-or-more-characters
```

Mark `ADMIN_PASSWORD` as a secret. Netlify automatically provisions the Postgres database from `netlify/database/migrations`, including starter portfolio and blog content, while the server creates the initial settings and administrator. Uploaded images are stored in the site-wide `portfolio-uploads` Blob store and survive new deploys.

After setting the variables, trigger **Deploys → Trigger deploy → Clear cache and deploy site**. Open `/studio-admin/login` on the published URL and sign in with `ADMIN_EMAIL` and `ADMIN_PASSWORD`.

When a custom domain is connected, change both `APP_ORIGIN` and `PUBLIC_URL` to the exact HTTPS custom domain and deploy again. Do not set `DATABASE_PATH`, `UPLOAD_DIR`, or `PORT` in Netlify.

For local Netlify emulation, install Netlify CLI 27.17 or newer, link the project, apply the local database migration, then run:

```bash
netlify database migrations apply
netlify dev
```

Regular `npm run dev` continues to use local SQLite and `uploads/` without requiring Netlify services.

## API notes

- Project forms accept YouTube watch, `youtu.be`, Shorts, and embed links. The server stores only the extracted video ID. Facebook and other HTTP(S) video links open on their platform. Image-only projects use an uploaded project image.
- Uploads accept genuine JPEG, PNG, and WebP files up to 10 MB, remove metadata, and produce optimized WebP files.
- Authenticated writes require the session CSRF token and an allowed request origin.
- API success responses use `{ "data": ... }`; failures use `{ "error": { "code", "message", "fields" } }`.

## Public site and SEO

The public routes are `/`, `/about`, `/portfolio`, `/portfolio/:slug`, `/blog`, `/blog/:slug`, and `/contact`. Project videos use thumbnail-first `youtube-nocookie.com` embeds and do not load an iframe until the visitor presses Play.

Express injects crawler-visible metadata for project and post detail routes. `/sitemap.xml` is generated from the active database, while `/robots.txt` excludes Studio Admin. Set `PUBLIC_URL` in production so canonical, Open Graph, sitemap, and robots URLs use the final domain.

## Motion and backgrounds

Site Settings controls solid, gradient, spotlight, grid, and collage backgrounds plus the global animation toggle. Collage mode uses uploaded images, CSS shapes, and film grain. Scroll reveals, count-up stats, route fades, link/card interactions, hidden-tab pausing, mobile simplification, and `prefers-reduced-motion` fallbacks are built in without an animation library.

## Data safety

Deleting a project, post, or replacing an image does not automatically delete its stored file. Locally those files remain under `uploads/`; on Netlify they remain in the `portfolio-uploads` Blob store. This avoids accidental removal of shared media.
