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

## Neon PostgreSQL

After linking the Neon project and running `neon deploy`, the app reads the pooled
`DATABASE_URL` from the environment or from `.env.local` / `.env`. With no
`DATABASE_URL`, the app uses local SQLite. Keep connection strings server-side.

Run `npm run db:migrate` to apply the portfolio schema using the direct
`DATABASE_URL_UNPOOLED`, then run `npm run build` and `npm start`. Set
`APP_ORIGIN` to the origin used to open Studio Admin and run
`npm run create-admin` to create its login on an empty database. The migration
does not seed demo data or copy data from Netlify. For the standalone Express
server, uploaded images are stored on disk under `UPLOAD_DIR`.

## Vercel preview and Netlify import

Vercel serves the Vite build and routes application pages and the Express API
through the portfolio function. Configure `DATABASE_URL` as a server-side
environment variable and connect a **private** Vercel Blob store to populate
`BLOB_READ_WRITE_TOKEN`. Keep preview and production configuration scoped to
their intended Neon database and Blob store. Set `PUBLIC_URL` on production to
the final HTTPS domain. Login and write requests use the same HTTPS origin.

Vercel accepts JPEG, PNG, and WebP uploads up to 4 MiB through Studio Admin.
The server verifies the decoded type and optimizes every upload to WebP at
300 KB or less. Neon stores references such as `/uploads/<name>.webp`. The
public image endpoint uses Vercel CDN caching. Authenticated admins can delete
an unreferenced upload using `DELETE /api/admin/uploads/<name>.webp` with the
session CSRF header. Removing an image from a record leaves the file intact.

### Netlify recovery and import checklist

1. **Identify the source.** In Netlify select the original project's production
   database branch and the site-wide `portfolio-uploads` store. Get the direct database
   connection and a Netlify token with access. Set `NETLIFY_SOURCE_DATABASE_URL`,
   `NETLIFY_SOURCE_SITE_ID`, `NETLIFY_SOURCE_TOKEN`, and
   `NETLIFY_SOURCE_ORIGINS` in your shell or an ignored env file. List the old
   Netlify URL and any custom domain as comma-separated HTTPS origins.
2. **Back up before importing.** Choose a new private directory outside this
   repository. Run `npm run export:netlify -- /private/path/netlify-backup`.
   It reads the database in a read-only snapshot and downloads the original
   blobs. Keep the completed `manifest.json`, `content.json`, and `uploads/`
   together. The manifest records row counts and SHA-256 hashes. Keep a second
   private copy. If you also need a full database disaster-recovery backup,
   use `pg_dump --format=custom` with the direct source connection and keep
   that archive private. It can contain password hashes and sessions.
3. **Rehearse on protected Preview.** Set the isolated destination
   `DATABASE_URL_UNPOOLED`, `BLOB_READ_WRITE_TOKEN`, and
   `NETLIFY_TARGET_ORIGIN` for the protected Preview. Run
   `npm run db:migrate` on that destination, then run
   `npm run import:netlify -- /private/path/netlify-backup`. The import verifies
   the backup before writing. Old-host image URLs become same-site
   `/uploads/…` paths, known old site links use the target origin, and other
   platforms' URLs keep their hosts. The importer preserves the original files
   in the backup, optimizes the copies, and reads each destination image back
   to check its bytes.
4. **Verify and prevent duplicates.** Match the printed destination counts for
   projects, posts, settings, messages, and uploads to the backup manifest.
   The importer refuses populated content tables, loads database rows in a
   transaction, and reuses identical uploaded bytes on retry. A conflicting
   image stops the import. Create the destination admin with
   `npm run create-admin`. Spot-check original project and blog URLs,
   thumbnails, draft visibility, inbox items, and admin editing. After a save,
   verify the same public URL updates within its cache lifetime.
5. **Keep production separate until ready.** Once the original content and
   rehearsal pass, repeat the import from the verified backup using production's
   connection, Blob token, and eventual canonical origin. Review the final
   deployment before any approved domain switch. Keep the original Netlify
   deployment, database, and blobs available as the rollback source.


After a partial launch, keep recovering into a clean, protected destination.
The importer refuses to write into the live database once its content tables
are populated. Compare slugs, settings keys, and upload filenames before
adding any recovered records to the live site through Studio Admin.

### Free-tier usage and monitoring

Limits checked November 26, 2026. Use the account dashboards for current usage and reset dates.

| Service | Included resources relevant to this portfolio | Where to monitor |
| --- | --- | --- |
| Vercel Hobby | 1 million edge requests and 1 million function invocations, 4 active CPU hours, 360 GB-hours of provisioned memory | Team **Usage**. Project **Observability** shows request and function metrics. [Hobby limits](https://vercel.com/docs/plans/hobby) |
| Vercel Blob on Hobby | 1 GB-month of storage, 10,000 simple operations, 2,000 advanced operations, 10 GB of Blob transfer | Team **Usage → Blob**. Preview and production stores share the Hobby allowance. [Blob limits](https://vercel.com/docs/vercel-blob/usage-and-pricing) |
| Neon Free | 100 compute-unit hours and 5 GB of public network transfer per project each month, plus 1 GB of Postgres storage per project | Neon Console **Usage** for the project and **Monitoring** for compute activity. The two branches share the project allowance. [Neon pricing](https://neon.com/pricing) |
| Netlify Free | 300 credits per team per billing cycle | Team **Usage & billing → Credit balance** and **Credit usage breakdown**. The suspension notice gives December 21, 2026 as the reset date for this team. [Netlify credit usage](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/monitor-usage-for-credit-based-plans/) |

Public API and page responses expire at Vercel's edge after 60 seconds. An
admin save writes to Neon immediately, and public requests can see the edit
when that cache entry expires. Visitors can reload an already open page to
pick up the new content. Images use unique URLs and a one-hour edge cache.
There is no recurring database poll. The server keeps at most five pooled
database connections per function instance and releases idle clients after
five seconds. Neon scales its compute down after inactivity.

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
