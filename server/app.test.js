import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import { randomBytes } from "node:crypto";
import path from "node:path";
import bcrypt from "bcrypt";
import request from "supertest";
import sharp from "sharp";
import { openDatabase } from "./db.js";
import { createApp } from "./app.js";

const origin = "http://localhost:5173";
let db, app, agent, csrf, tempDir;

before(async () => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "portfolio-test-"));
  db = openDatabase(":memory:");
  db.prepare(
    "INSERT INTO users (email, password_hash, created_at) VALUES (?, ?, ?)",
  ).run(
    "admin@example.com",
    await bcrypt.hash("a-strong-password", 4),
    new Date().toISOString(),
  );
  app = createApp(db, {
    uploadDir: tempDir,
    origins: [origin],
    disableRateLimit: true,
    production: false,
  });
  agent = request.agent(app);
  const login = await agent
    .post("/api/admin/login")
    .set("Origin", origin)
    .send({ email: "admin@example.com", password: "a-strong-password" });
  csrf = login.body.data.csrfToken;
});

after(() => {
  db.close();
  fs.rmSync(tempDir, { recursive: true, force: true });
});

test("login requires an approved origin and hides auth details", async () => {
  await request(app)
    .post("/api/admin/login")
    .send({ email: "admin@example.com", password: "wrong-password" })
    .expect(403);
  const response = await request(app)
    .post("/api/admin/login")
    .set("Origin", origin)
    .send({ email: "admin@example.com", password: "wrong-password" })
    .expect(401);
  assert.equal(response.body.error.code, "INVALID_LOGIN");
});

test("login accepts the deployed site's own origin", async () => {
  const response = await request(app)
    .post("/api/admin/login")
    .set("Host", "portfolio.example")
    .set("Origin", "http://portfolio.example")
    .send({ email: "admin@example.com", password: "a-strong-password" })
    .expect(200);
  assert.equal(response.body.data.authenticated, true);
});

test("admin mutations require a CSRF token", async () => {
  await agent
    .post("/api/admin/projects")
    .set("Origin", origin)
    .send({})
    .expect(403);
});

test("creates a project from a YouTube URL and stores only the ID", async () => {
  const response = await agent
    .post("/api/admin/projects")
    .set("Origin", origin)
    .set("X-CSRF-Token", csrf)
    .send({
      title: "Test Film",
      category: "Documentary",
      youtubeUrl: "https://youtube.com/shorts/M7lc1UVf-VE?feature=share",
      description: "A test project",
      tools: "Resolve, Audition",
      featured: true,
      sortOrder: 2,
    })
    .expect(201);
  assert.equal(response.body.data.youtubeId, "M7lc1UVf-VE");
  assert.equal(
    response.body.data.thumbnailUrl,
    "https://i.ytimg.com/vi/M7lc1UVf-VE/hqdefault.jpg",
  );
  const stored = db
    .prepare("SELECT youtube_id FROM projects WHERE id = ?")
    .get(response.body.data.id);
  assert.deepEqual(stored, { youtube_id: "M7lc1UVf-VE" });
});

test("filters Media Archives by group and subcategory and accepts image-only projects", async () => {
  const image = "/uploads/abcd.webp";
  const response = await agent
    .post("/api/admin/projects")
    .set("Origin", origin)
    .set("X-CSRF-Token", csrf)
    .send({ title: "Campaign Poster", category: "Event Posters", customThumbnail: image, campaignHighlight: true, duration: "01:30" })
    .expect(201);
  assert.equal(response.body.data.youtubeId, "");
  assert.equal(response.body.data.thumbnailUrl, image);

  for (const category of ["Graphics Design", "Event Posters"]) {
    const result = await request(app).get("/api/projects").query({ category }).expect(200);
    assert.deepEqual(result.body.data.map((item) => item.id), [response.body.data.id]);
  }
  const highlights = await request(app).get("/api/projects").query({ campaign: "true" }).expect(200);
  assert.deepEqual(highlights.body.data.map((item) => item.id), [response.body.data.id]);
  assert.equal(highlights.body.data[0].duration, "01:30");
  assert.equal(highlights.body.data[0].campaignHighlight, true);
  await agent.put(`/api/admin/projects/${response.body.data.id}`)
    .set("Origin", origin)
    .set("X-CSRF-Token", csrf)
    .send({ title: "Campaign Poster", category: "Event Posters", customThumbnail: image, duration: "" })
    .expect(200);
  const cleared = await request(app).get("/api/projects").query({ campaign: "true" }).expect(200);
  assert.deepEqual(cleared.body.data, []);
  const video = await request(app).get("/api/projects").query({ category: "Video Production" }).expect(200);
  assert.ok(video.body.data.some((item) => item.category === "Documentaries"));
  assert.ok(!video.body.data.some((item) => item.id === response.body.data.id));

  await agent
    .post("/api/admin/projects")
    .set("Origin", origin)
    .set("X-CSRF-Token", csrf)
    .send({ title: "Missing media", category: "Behind The Scenes" })
    .expect(422);
});

test("stores external video links and keeps YouTube inline", async () => {
  const write = (route, videoUrl) => {
    const call = route ? agent.put(`/api/admin/projects/${route}`) : agent.post("/api/admin/projects");
    return call.set("Origin", origin).set("X-CSRF-Token", csrf)
      .send({ title: "Platform video", category: "Video Production", videoUrl });
  };

  const facebook = "https://www.facebook.com/watch/?v=123456";
  const result = await write(null, facebook).expect(201);
  const { id, slug } = result.body.data;
  assert.equal(result.body.data.youtubeId, "");
  assert.equal(result.body.data.externalVideoUrl, facebook);
  assert.equal(result.body.data.thumbnailUrl, "/cinema-camera-hero-640.webp");

  const vimeo = "https://vimeo.com/123456";
  await write(id, vimeo).expect(200);
  const publicProject = await request(app).get(`/api/projects/${slug}`).expect(200);
  assert.equal(publicProject.body.data.externalVideoUrl, vimeo);

  const youtube = await write(id, "https://www.youtube-nocookie.com/embed/M7lc1UVf-VE").expect(200);
  assert.equal(youtube.body.data.youtubeId, "M7lc1UVf-VE");
  assert.equal(youtube.body.data.externalVideoUrl, "");
  await write(id, "javascript:alert(1)").expect(422);
  await write(id, "https://www.youtube.com/watch").expect(422);
});

test("validates project fields and creates unique slugs", async () => {
  const invalid = await agent
    .post("/api/admin/projects")
    .set("Origin", origin)
    .set("X-CSRF-Token", csrf)
    .send({
      title: "Bad",
      category: "Other",
      youtubeUrl: "https://vimeo.com/123",
    })
    .expect(422);
  assert.ok(invalid.body.error.fields.youtubeUrl);
  const payload = {
    title: "Test Film",
    category: "Graphics",
    youtubeUrl: "https://youtu.be/jNQXAC9IVRw",
  };
  const second = await agent
    .post("/api/admin/projects")
    .set("Origin", origin)
    .set("X-CSRF-Token", csrf)
    .send(payload)
    .expect(201);
  assert.equal(second.body.data.slug, "test-film-2");
});

test("accepts real images, normalizes to webp, and rejects video", async () => {
  const jpeg = await sharp({
    create: { width: 20, height: 10, channels: 3, background: "#ff0000" },
  })
    .jpeg()
    .toBuffer();
  const uploaded = await agent
    .post("/api/admin/upload")
    .set("Origin", origin)
    .set("X-CSRF-Token", csrf)
    .attach("image", jpeg, { filename: "frame.jpg", contentType: "image/jpeg" })
    .expect(201);
  assert.equal(uploaded.body.data.mimeType, "image/webp");
  assert.ok(
    fs.existsSync(path.join(tempDir, path.basename(uploaded.body.data.url))),
  );
  await agent
    .post("/api/admin/upload")
    .set("Origin", origin)
    .set("X-CSRF-Token", csrf)
    .attach("image", Buffer.from("fake video"), {
      filename: "clip.mp4",
      contentType: "video/mp4",
    })
    .expect(415);
});

test("optimizes Blob uploads and protects deletion on Vercel", async () => {
  const entries = new Map();
  const blobStore = {
    async set(key, value) { entries.set(key, Buffer.from(value)); },
    async delete(key) { entries.delete(key); },
    async get(key) {
      const value = entries.get(key);
      return value && value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength);
    },
  };
  const blobApp = createApp(db, {
    blobStore,
    vercel: true,
    uploadLimit: 4 * 1024 * 1024,
    origins: [origin],
    disableRateLimit: true,
    production: false,
  });
  const blobAgent = request.agent(blobApp);
  const login = await blobAgent
    .post("/api/admin/login")
    .set("Origin", origin)
    .send({ email: "admin@example.com", password: "a-strong-password" })
    .expect(200);
  const image = await sharp(randomBytes(1000 * 1000 * 3), {
    raw: { width: 1000, height: 1000, channels: 3 },
  }).png().toBuffer();
  const headers = { Origin: origin, "X-CSRF-Token": login.body.data.csrfToken };
  await request(blobApp).post("/api/admin/upload").set(headers)
    .attach("image", image, { filename: "frame.png", contentType: "image/png" }).expect(401);
  await blobAgent.post("/api/admin/upload").set(headers)
    .attach("image", Buffer.alloc(4 * 1024 * 1024 + 1), { filename: "large.png", contentType: "image/png" }).expect(413);
  const uploaded = await blobAgent.post("/api/admin/upload").set(headers)
    .attach("image", image, { filename: "frame.png", contentType: "image/png" }).expect(201);

  const url = uploaded.body.data.url;
  assert.equal(entries.size, 1);
  assert.ok(uploaded.body.data.size <= 300_000);
  await request(blobApp).get(url).expect("Content-Type", /image\/webp/)
    .expect("Vercel-CDN-Cache-Control", "public, s-maxage=3600").expect(200);
  await request(blobApp).get("/api/settings")
    .expect("Vercel-CDN-Cache-Control", "public, s-maxage=60").expect(200);

  const deleteRoute = `/api/admin${url}`;
  await request(blobApp).delete(deleteRoute).expect(401);
  await blobAgent.delete(deleteRoute).set("Origin", origin).expect(403);
  await blobAgent.put("/api/admin/settings").set(headers).send({ logo: url }).expect(200);
  await blobAgent.delete(deleteRoute).set(headers).expect(409);
  await blobAgent.put("/api/admin/settings").set(headers).send({ logo: "" }).expect(200);
  await blobAgent.delete(deleteRoute).set(headers).expect(204);
  await request(blobApp).get(url).expect(404);
});

test("persists services and stats settings", async () => {
  const response = await agent
    .put("/api/admin/settings")
    .set("Origin", origin)
    .set("X-CSRF-Token", csrf)
    .send({
      siteName: "New Studio",
      services: [{ title: "Editing", description: "Cuts" }],
      stats: [{ label: "Films", value: 12, suffix: "+" }],
      socialLinks: { facebook: "https://facebook.com/example" },
      backgroundVideoUrl: "https://cdn.example.com/background.mp4",
      homeServicesTitle: "From idea to final frame",
      contactProjectTypes: ["Film", "Commercial"],
      backgroundMode: "collage",
    })
    .expect(200);
  assert.equal(response.body.data.services[0].title, "Editing");
  assert.equal(response.body.data.stats[0].value, 12);
  assert.equal(response.body.data.stats[0].suffix, "+");
  assert.equal(response.body.data.socialLinks.facebook, "https://facebook.com/example");
  assert.equal(response.body.data.backgroundVideoUrl, "https://cdn.example.com/background.mp4");
  assert.equal(response.body.data.homeServicesTitle, "From idea to final frame");
  assert.deepEqual(response.body.data.contactProjectTypes, ["Film", "Commercial"]);
});

test("round-trips the complete site settings payload", async () => {
  const current = (await agent.get("/api/admin/settings").expect(200)).body.data;
  const response = await agent
    .put("/api/admin/settings")
    .set("Origin", origin)
    .set("X-CSRF-Token", csrf)
    .send({ ...current, heroImage: "/cinema-camera-hero.png" })
    .expect(200);
  assert.equal(response.body.data.heroImage, "/cinema-camera-hero.png");
  assert.deepEqual(response.body.data.contactProjectTypes, current.contactProjectTypes);
});

test("saves every available background mode", async () => {
  for (const backgroundMode of ["solid", "gradient", "spotlight", "grid", "collage"]) {
    const response = await agent
      .put("/api/admin/settings")
      .set("Origin", origin)
      .set("X-CSRF-Token", csrf)
      .send({ backgroundMode })
      .expect(200);
    assert.equal(response.body.data.backgroundMode, backgroundMode);
  }
});

test("only successful public content reads opt into CDN caching", async () => {
  for (const path of ["/api/settings", "/api/projects", "/api/posts"]) {
    await request(app)
      .get(path)
      .expect("Netlify-CDN-Cache-Control", "public, s-maxage=60")
      .expect("Cache-Control", "no-store")
      .expect(200);
  }

  const missing = await request(app).get("/api/posts/missing-post").expect(404);
  const admin = await agent.get("/api/admin/settings").expect(200);
  for (const response of [missing, admin]) {
    assert.equal(response.headers["netlify-cdn-cache-control"], undefined);
    assert.equal(response.headers["cache-control"], "no-store");
  }
});

test("creates persistent archive categories and subcategories for projects", async () => {
  const create = (name, parent = "") => agent.post("/api/admin/settings/archive-categories")
    .set("Origin", origin)
    .set("X-CSRF-Token", csrf)
    .send({ name, parent });
  await create("Editorial").expect(201);
  await create("Case Studies", "Editorial").expect(201);
  await create("editorial").expect(422);
  await create("Unknown child", "Missing parent").expect(422);
  await create("Campaign Highlights").expect(422);
  await request(app).post("/api/admin/settings/archive-categories")
    .send({ name: "Unauthorized" }).expect(401);

  const project = await agent.post("/api/admin/projects")
    .set("Origin", origin)
    .set("X-CSRF-Token", csrf)
    .send({ title: "Editorial Project", category: "Case Studies", customThumbnail: "/uploads/abcd.webp" })
    .expect(201);

  for (const category of ["Editorial", "Case Studies"]) {
    const result = await request(app).get("/api/projects").query({ category }).expect(200);
    assert.deepEqual(result.body.data.map((item) => item.id), [project.body.data.id]);
  }
  await agent.put("/api/admin/settings")
    .set("Origin", origin)
    .set("X-CSRF-Token", csrf)
    .send({ archiveCovers: { Editorial: "/uploads/abcd.webp" } }).expect(200);
  const settings = await request(app).get("/api/settings").expect(200);
  assert.deepEqual(settings.body.data.archiveTaxonomy.Editorial, ["Case Studies"]);
  assert.equal(settings.body.data.archiveCovers.Editorial, "/uploads/abcd.webp");
  const categoryRoute = (name) => `/api/admin/settings/archive-categories/${encodeURIComponent(name)}`;
  await agent.delete(categoryRoute("Editorial")).set("Origin", origin).set("X-CSRF-Token", csrf).expect(409);
  await agent.delete(categoryRoute("Case Studies")).set("Origin", origin).set("X-CSRF-Token", csrf).expect(409);
  await agent.put(categoryRoute("Case Studies")).set("Origin", origin).set("X-CSRF-Token", csrf)
    .send({ name: "Long Form" }).expect(200);
  await agent.put(categoryRoute("Editorial")).set("Origin", origin).set("X-CSRF-Token", csrf)
    .send({ name: "Editorial Work" }).expect(200);
  const renamed = await request(app).get("/api/settings").expect(200);
  assert.deepEqual(renamed.body.data.archiveTaxonomy["Editorial Work"], ["Long Form"]);
  assert.equal(renamed.body.data.archiveCovers["Editorial Work"], "/uploads/abcd.webp");
  const filtered = await request(app).get("/api/projects").query({ category: "Editorial Work" }).expect(200);
  assert.deepEqual(filtered.body.data.map(({ category }) => category), ["Long Form"]);
  await agent.delete(`/api/admin/projects/${project.body.data.id}`).set("Origin", origin).set("X-CSRF-Token", csrf).expect(200);
  await agent.delete(categoryRoute("Long Form")).set("Origin", origin).set("X-CSRF-Token", csrf).expect(200);
  const removed = await agent.delete(categoryRoute("Editorial Work")).set("Origin", origin).set("X-CSRF-Token", csrf).expect(200);
  assert.equal(Object.hasOwn(removed.body.data, "Editorial Work"), false);

});

test("saves, validates, and clears archive category covers", async () => {
  const cover = "/uploads/abcd.webp";
  const write = (archiveCovers) => agent.put("/api/admin/settings")
    .set("Origin", origin)
    .set("X-CSRF-Token", csrf)
    .send({ archiveCovers });
  await write({ "Video Production": cover }).expect(200);
  await write({ "Graphics Design": cover }).expect(200);
  const settings = await request(app).get("/api/settings").expect(200);
  assert.equal(settings.body.data.archiveCovers["Video Production"], cover);
  assert.equal(settings.body.data.archiveCovers["Graphics Design"], cover);
  await write({ "Video Production": "https://example.com/cover.jpg" }).expect(422);
  const cleared = await write({ "Video Production": "" }).expect(200);
  assert.equal(cleared.body.data.archiveCovers["Video Production"], "");
});

test("rejects unsafe settings links and non-uploaded asset paths", async () => {
  const settings = await agent
    .put("/api/admin/settings")
    .set("Origin", origin)
    .set("X-CSRF-Token", csrf)
    .send({
      contactEmail: "not-an-email",
      logo: "https://example.com/logo.png",
      socialLinks: { youtube: "javascript:alert(1)" },
      backgroundVideoUrl: "javascript:alert(1)",
    })
    .expect(422);
  assert.ok(settings.body.error.fields.contactEmail);
  assert.ok(settings.body.error.fields.logo);
  assert.ok(settings.body.error.fields["socialLinks.youtube"]);
  assert.ok(settings.body.error.fields.backgroundVideoUrl);
  const project = await agent
    .post("/api/admin/projects")
    .set("Origin", origin)
    .set("X-CSRF-Token", csrf)
    .send({
      title: "Unsafe thumbnail",
      category: "Graphics",
      youtubeUrl: "https://youtu.be/M7lc1UVf-VE",
      customThumbnail: "https://example.com/image.jpg",
    })
    .expect(422);
  assert.ok(project.body.error.fields.customThumbnail);
});

test("contact honeypot is ignored and unread counts update", async () => {
  await request(app)
    .post("/api/contact")
    .send({ name: "Bot", website: "spam.example" })
    .expect(201);
  assert.equal(
    db.prepare("SELECT COUNT(*) count FROM messages").get().count,
    0,
  );
  await request(app)
    .post("/api/contact")
    .send({
      name: "A Person",
      email: "person@example.com",
      projectType: "Editing",
      message: "This is a real project message.",
    })
    .expect(201);
  let dashboard = await agent.get("/api/admin/dashboard").expect(200);
  assert.equal(dashboard.body.data.unreadMessages, 1);
  const message = (await agent.get("/api/admin/messages").expect(200)).body
    .data[0];
  await agent
    .patch(`/api/admin/messages/${message.id}`)
    .set("Origin", origin)
    .set("X-CSRF-Token", csrf)
    .send({ isRead: true })
    .expect(200);
  dashboard = await agent.get("/api/admin/dashboard").expect(200);
  assert.equal(dashboard.body.data.unreadMessages, 0);
});

test("serves crawler controls and database-backed sitemap", async () => {
  const robots = await request(app).get("/robots.txt").expect(200);
  assert.match(robots.text, /Disallow: \/studio-admin/);
  assert.match(robots.text, /Sitemap: http:\/\/127\.0\.0\.1:\d+\/sitemap\.xml/);
  const sitemap = await request(app).get("/sitemap.xml").expect(200);
  assert.match(sitemap.text, /portfolio\/test-film/);
  assert.match(sitemap.headers["content-type"], /application\/xml/);
});

test("uses baseline security headers and JSON for unknown API routes", async () => {
  const response = await request(app).get("/api/not-a-route").expect(404);
  assert.equal(response.body.error.code, "NOT_FOUND");
  assert.equal(response.headers["x-content-type-options"], "nosniff");
  assert.equal(
    response.headers["referrer-policy"],
    "strict-origin-when-cross-origin",
  );
  assert.match(response.headers["permissions-policy"], /camera=\(\)/);
});
