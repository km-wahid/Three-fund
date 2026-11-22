import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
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

test("stores and serves production uploads through blob storage", async () => {
  const entries = new Map();
  const blobStore = {
    async set(key, value) { entries.set(key, Buffer.from(value)); },
    async get(key) {
      const value = entries.get(key);
      return value && value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength);
    },
  };
  const blobApp = createApp(db, {
    blobStore,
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
  const image = await sharp({
    create: { width: 12, height: 12, channels: 3, background: "#830000" },
  }).png().toBuffer();
  const uploaded = await blobAgent
    .post("/api/admin/upload")
    .set("Origin", origin)
    .set("X-CSRF-Token", login.body.data.csrfToken)
    .attach("image", image, { filename: "frame.png", contentType: "image/png" })
    .expect(201);
  assert.equal(entries.size, 1);
  await request(blobApp).get(uploaded.body.data.url).expect("Content-Type", /image\/webp/).expect(200);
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

test("notifies open public pages after an admin content update", async () => {
  const server = app.listen(0);
  const controller = new AbortController();
  try {
    const address = server.address();
    const response = await fetch(`http://127.0.0.1:${address.port}/api/updates`, {
      signal: controller.signal,
    });
    assert.match(response.headers.get("content-type"), /text\/event-stream/);
    const reader = response.body.getReader();
    await reader.read();
    const update = reader.read();
    await agent
      .put("/api/admin/settings")
      .set("Origin", origin)
      .set("X-CSRF-Token", csrf)
      .send({ backgroundMode: "gradient" })
      .expect(200);
    const result = await Promise.race([
      update,
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error("Public update was not published")), 1000),
      ),
    ]);
    assert.match(new TextDecoder().decode(result.value), /data: \d+/);
    await reader.cancel();
  } finally {
    controller.abort();
    await new Promise((resolve) => server.close(resolve));
  }
});

test("commits a fresh public revision before an admin save completes", async () => {
  const before = await request(app).get("/api/content-version").expect(200);
  await agent
    .put("/api/admin/settings")
    .set("Origin", origin)
    .set("X-CSRF-Token", csrf)
    .send({ backgroundMode: "spotlight" })
    .expect(200);
  const after = await request(app).get("/api/content-version").expect(200);
  assert.notEqual(after.body.data, before.body.data);
  assert.match(after.headers["cache-control"], /no-store/);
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
