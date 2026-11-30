import { extraSiteCopy, typographyFields } from "../shared/site-copy.js";
import { defaultHeroLabels, heroLabelMinSize, heroLabelMaxSize, heroLabelMaxLength } from "../shared/hero-labels.js";
import { archiveCategories, archiveCategoriesFor, archiveCategory, legacyCategories } from "../shared/media-archives.js";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import express from "express";
import rateLimit from "express-rate-limit";
import multer from "multer";
import sharp from "sharp";
import bcrypt from "bcrypt";
import { defaultSettings, fonts } from "./defaults.js";
import { config as defaultConfig } from "./config.js";
import { archiveTaxonomyKey, getArchiveTaxonomy, getSettings, saveSettings } from "./settings-db.js";
import { extractYouTubeId, youtubeThumbnail } from "./youtube.js";
import { optimizeImage } from "./optimize-image.js";
import { sitemapXml } from "./seo.js";

const now = () => new Date().toISOString();
const bool = (value) => Boolean(Number(value));
const hash = (value) => crypto.createHash("sha256").update(value).digest("hex");
const cleanText = (value, max = 5000) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const colorPattern = /^#[0-9a-f]{6}$/i;
const assetPattern = /^\/uploads\/[a-f0-9-]+\.webp$/i;
const settingsAssetPattern = /^(?:\/uploads\/[a-f0-9-]+\.webp|\/cinema-camera-hero\.png)$/i;
const safeHttpUrl = (value) => {
  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
};

function slugify(value) {
  return (
    cleanText(value, 100)
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "") || "item"
  );
}

async function uniqueSlug(db, table, title, excludeId) {
  const base = slugify(title);
  let slug = base;
  let index = 2;
  const query = db.prepare(`SELECT id FROM ${table} WHERE slug = ?`);
  while (true) {
    const found = await query.get(slug);
    if (!found || String(found.id) === String(excludeId)) return slug;
    slug = `${base}-${index++}`;
  }
}

function parseCookies(header = "") {
  return Object.fromEntries(
    header
      .split(";")
      .map((part) => part.trim().split("="))
      .filter(([key, value]) => key && value)
      .map(([key, value]) => [key, decodeURIComponent(value)]),
  );
}

function projectJson(row) {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    category: archiveCategory(row.category),
    youtubeId: row.youtube_id,
    externalVideoUrl: row.external_video_url || "",
    customThumbnail: row.custom_thumbnail || "",
    thumbnailUrl: row.custom_thumbnail || (row.youtube_id ? youtubeThumbnail(row.youtube_id) : "/cinema-camera-hero-640.webp"),
    description: row.description,
    tools: JSON.parse(row.tools || "[]"),
    credits: row.credits,
    featured: bool(row.featured),
    campaignHighlight: bool(row.campaign_highlight),
    duration: row.duration || "",
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function postJson(row) {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    coverImage: row.cover_image || "",
    body: row.body,
    published: bool(row.published),
    publishedAt: row.published_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function messageJson(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    projectType: row.project_type,
    message: row.message,
    isRead: bool(row.is_read),
    createdAt: row.created_at,
  };
}

function validateProject(input, taxonomy) {
  const errors = {};
  const title = cleanText(input.title, 120);
  const category = archiveCategory(cleanText(input.category, 40));
  let youtubeId = "";
  let externalVideoUrl = "";
  if (!title) errors.title = "Title is required";
  if (!archiveCategories(taxonomy).includes(category))
    errors.category = "Choose a valid category";
  const videoField = Object.hasOwn(input, "videoUrl") ? "videoUrl" : "youtubeUrl";
  const videoInput = input[videoField];
  try {
    if (videoInput != null && (typeof videoInput !== "string" || videoInput.trim())) {
      if (videoField === "youtubeUrl") {
        youtubeId = extractYouTubeId(videoInput);
      } else {
        if (typeof videoInput !== "string" || videoInput.length > 2048)
          throw new Error("Enter a valid video URL");
        const url = new URL(videoInput.trim());
        if (!["http:", "https:"].includes(url.protocol) || url.username || url.password)
          throw new Error("Use an HTTP or HTTPS video URL without credentials");
        if (/^(?:[^.]+\.)*(?:youtube\.com|youtu\.be|youtube-nocookie\.com)$/i.test(url.hostname)) {
          youtubeId = extractYouTubeId(url.href);
        } else {
          externalVideoUrl = url.href;
        }
      }
    }
  } catch (error) {
    errors[videoField] = error instanceof TypeError ? "Enter a valid video URL" : error.message;
  }
  const tools = Array.isArray(input.tools)
    ? input.tools
        .map((tool) => cleanText(tool, 60))
        .filter(Boolean)
        .slice(0, 20)
    : cleanText(input.tools, 500)
        .split(",")
        .map((tool) => tool.trim())
        .filter(Boolean)
        .slice(0, 20);
  const duration = cleanText(input.duration, 20);
  if (duration && !/^(?:\d+:)?\d+:[0-5]\d$/.test(duration))
    errors.duration = "Use a duration like 01:30";
  const customThumbnail = cleanText(input.customThumbnail, 300);
  if (customThumbnail && !assetPattern.test(customThumbnail))
    errors.customThumbnail = "Upload the thumbnail through Studio Admin";
  if (!youtubeId && !externalVideoUrl && !customThumbnail && !errors[videoField]) {
    errors[videoField] = "Add a video link or upload a project image";
    errors.customThumbnail = errors[videoField];
  }
  return {
    errors,
    value: {
      title,
      category,
      youtubeId,
      externalVideoUrl,
      customThumbnail,
      description: cleanText(input.description, 10000),
      tools,
      credits: cleanText(input.credits, 3000),
      featured: input.featured ? 1 : 0,
      campaignHighlight: input.campaignHighlight ? 1 : 0,
      duration,
      sortOrder: Number.isFinite(Number(input.sortOrder))
        ? Math.trunc(Number(input.sortOrder))
        : 0,
    },
  };
}

function validatePost(input) {
  const errors = {};
  const value = {
    title: cleanText(input.title, 160),
    coverImage: cleanText(input.coverImage, 300),
    body: cleanText(input.body, 50000),
    published: input.published ? 1 : 0,
  };
  if (!value.title) errors.title = "Title is required";
  if (!value.body) errors.body = "Body is required";
  if (value.coverImage && !assetPattern.test(value.coverImage))
    errors.coverImage = "Upload the cover image through Studio Admin";
  return { errors, value };
}

const appearanceOverrides = ["headerColor", "footerColor", "iconColor"];

function validateSettings(input, current) {
  const errors = {};
  if (
    "contactEmail" in input &&
    !emailPattern.test(cleanText(input.contactEmail, 200))
  )
    errors.contactEmail = "Enter a valid contact email";
  for (const key of ["accentColor", "backgroundColor", "textColor"])
    if (key in input && !colorPattern.test(input[key]))
      errors[key] = "Choose a valid six-digit color";
  for (const key of appearanceOverrides)
    if (key in input && input[key] !== "" && (typeof input[key] !== "string" || !colorPattern.test(input[key])))
      errors[key] = "Choose a valid six-digit color or leave blank";
  if ("heroLabels" in input && (
    !Array.isArray(input.heroLabels) ||
    input.heroLabels.length > defaultHeroLabels.length ||
    input.heroLabels.some((label) => typeof label !== "string" || label.trim().length > heroLabelMaxLength)
  )) errors.heroLabels = `Use up to three labels of ${heroLabelMaxLength} characters each`;
  if ("heroLabelSize" in input && (
    !Number.isInteger(input.heroLabelSize) ||
    input.heroLabelSize < heroLabelMinSize ||
    input.heroLabelSize > heroLabelMaxSize
  )) errors.heroLabelSize = `Choose a size from ${heroLabelMinSize} to ${heroLabelMaxSize} px`;
  if ("textSizes" in input && (!input.textSizes || typeof input.textSizes !== "object" ||
    Array.isArray(input.textSizes) || Object.entries(input.textSizes).some(([key, size]) =>
      !Object.hasOwn(typographyFields, key) || !Number.isInteger(size) || size < 12 || size > 120
    ))) errors.textSizes = "Choose text sizes from 12 to 120 px";
  if ("font" in input && !fonts.includes(input.font))
    errors.font = "Choose an available font";
  if (
    "backgroundMode" in input &&
    !["solid", "gradient", "spotlight", "grid", "collage"].includes(input.backgroundMode)
  )
    errors.backgroundMode = "Choose an available background mode";
  for (const key of ["logo", "favicon", "aboutPhoto", "heroImage"])
    if (input[key] && !(key === "heroImage" ? settingsAssetPattern : assetPattern).test(input[key]))
      errors[key] = "Upload this image through Studio Admin";
  if (
    Array.isArray(input.collageImages) &&
    input.collageImages.some((value) => !assetPattern.test(value))
  )
    errors.collageImages = "Collage images must be Studio uploads";
  if ("archiveCovers" in input) {
    const covers = input.archiveCovers;
    if (!covers || typeof covers !== "object" || Array.isArray(covers)) {
      errors.archiveCovers = "Choose a cover image for each archive category";
    } else {
      for (const group of Object.keys(current.archiveTaxonomy)) {
        const cover = covers[group];
        if (cover !== undefined && (typeof cover !== "string" || (cover && !assetPattern.test(cover))))
          errors[`archiveCovers.${group}`] = "Upload this cover through Studio Admin";
      }
    }
  }
  if (input.socialLinks && typeof input.socialLinks === "object") {
    for (const key of ["facebook", "instagram", "linkedin", "youtube"])
      if (input.socialLinks[key] && !safeHttpUrl(input.socialLinks[key]))
        errors[`socialLinks.${key}`] = "Use an http or https URL";
  }
  if (input.backgroundVideoUrl && !safeHttpUrl(input.backgroundVideoUrl))
    errors.backgroundVideoUrl = "Use an http or https video URL";
  return errors;
}

function sanitizeSettings(input, current) {
  const value = { ...current };
  const textFields = [
    ...Object.keys(extraSiteCopy),
    "siteName",
    "logo",
    "favicon",
    "heroHeadline",
    "heroSubtitle",
    "heroImage",
    "backgroundVideoUrl",
    "primaryButtonLabel",
    "secondaryButtonLabel",
    "homeServicesTitle",
    "homeServicesIntro",
    "aboutPageTitle",
    "aboutPageIntro",
    "aboutStoryTitle",
    "aboutFinaleTitle",
    "aboutFinaleText",
    "portfolioTitle",
    "blogTitle",
    "contactHeadline",
    "contactIntro",
    "footerKicker",
    "footerHeadline",
    "contactEmail",
    "aboutText",
    "aboutPhoto",
  ];
  for (const key of textFields)
    if (key in input)
      value[key] = cleanText(input[key], key === "aboutText" ? 20000 : 500);
  for (const key of ["accentColor", "backgroundColor", "textColor"]) {
    if (key in input && colorPattern.test(input[key])) value[key] = input[key];
  }
  for (const key of appearanceOverrides)
    if (key in input) value[key] = input[key];
  if ("heroLabels" in input)
    value.heroLabels = input.heroLabels.map((label) => cleanText(label, heroLabelMaxLength));
  if ("heroLabelSize" in input) value.heroLabelSize = input.heroLabelSize;
  if ("textSizes" in input) value.textSizes = input.textSizes;
  if (fonts.includes(input.font)) value.font = input.font;
  if (["solid", "gradient", "spotlight", "grid", "collage"].includes(input.backgroundMode))
    value.backgroundMode = input.backgroundMode;
  if ("animationsEnabled" in input)
    value.animationsEnabled = Boolean(input.animationsEnabled);
  if (Array.isArray(input.collageImages))
    value.collageImages = input.collageImages
      .map((item) => cleanText(item, 300))
      .filter(Boolean)
      .slice(0, 12);
  if (Array.isArray(input.contactProjectTypes))
    value.contactProjectTypes = input.contactProjectTypes
      .map((item) => cleanText(item, 100))
      .filter(Boolean)
      .slice(0, 20);
  if (input.archiveCovers)
    value.archiveCovers = Object.fromEntries(Object.keys(current.archiveTaxonomy).map((group) => [
      group, input.archiveCovers[group] ?? current.archiveCovers?.[group] ?? "",
    ]));
  if (input.socialLinks && typeof input.socialLinks === "object") {
    value.socialLinks = Object.fromEntries(
      ["facebook", "instagram", "linkedin", "youtube"].map((key) => [
        key,
        cleanText(input.socialLinks[key], 300),
      ]),
    );
  }
  if (Array.isArray(input.services))
    value.services = input.services
      .slice(0, 12)
      .map((item) => ({
        title: cleanText(item?.title, 100),
        description: cleanText(item?.description, 500),
      }))
      .filter((item) => item.title);
  if (Array.isArray(input.stats))
    value.stats = input.stats
      .slice(0, 12)
      .map((item) => ({
        label: cleanText(item?.label, 100),
        value: Math.max(
          0,
          Math.min(999999, Math.trunc(Number(item?.value) || 0)),
        ),
        suffix: cleanText(item?.suffix, 4),
      }))
      .filter((item) => item.label);
  return value;
}

export function createApp(db, options = {}) {
  const config = { ...defaultConfig, ...options };
  if (!options.blobStore) fs.mkdirSync(config.uploadDir, { recursive: true });
  const app = express();
  if (config.trustProxy) app.set("trust proxy", 1);
  app.disable("x-powered-by");
  app.use((_req, res, next) => {
    res.set({
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
      "Cross-Origin-Opener-Policy": "same-origin",
    });
    next();
  });
  app.use(express.json({ limit: "1mb" }));
  if (options.blobStore) {
    app.get("/uploads/:filename", async (req, res) => {
      if (!/^[a-f0-9-]+\.webp$/i.test(req.params.filename)) return res.sendStatus(404);
      const image = await options.blobStore.get(req.params.filename, { type: "arrayBuffer" });
      if (!image) return res.sendStatus(404);
      res.set({ "Content-Type": "image/webp", "Cache-Control": config.vercel ? "public, max-age=300" : "public, max-age=31536000, immutable" });
      if (config.vercel) res.set("Vercel-CDN-Cache-Control", "public, s-maxage=3600");
      res.send(Buffer.from(image));
    });
  } else {
    app.use(
      "/uploads",
      express.static(config.uploadDir, {
        fallthrough: false,
        maxAge: config.production ? "1y" : 0,
      }),
    );
  }
  app.use("/studio-admin", (_req, res, next) => {
    res.set("X-Robots-Tag", "noindex, nofollow");
    next();
  });
  const publicBase = (req) =>
    config.publicUrl || `${req.protocol}://${req.get("host")}`;
  app.get("/robots.txt", (req, res) =>
    res
      .type("text/plain")
      .send(
        `User-agent: *\nDisallow: /studio-admin\nSitemap: ${publicBase(req)}/sitemap.xml\n`,
      ),
  );
  app.get("/sitemap.xml", async (req, res) => {
    const sitemap = await sitemapXml(db, publicBase(req));
    if (config.vercel) res.set("Vercel-CDN-Cache-Control", "public, s-maxage=60");
    res.type("application/xml").send(sitemap);
  });

  const allowedOrigin = (req) => {
    const origin = req.get("origin");
    if (!origin) return false;
    const requestOrigin = `${req.protocol}://${req.get("host")}`;
    return origin === requestOrigin || config.origins.includes(origin.replace(/\/$/, ""));
  };
  const requireOrigin = (req, res, next) =>
    allowedOrigin(req)
      ? next()
      : res
          .status(403)
          .json({
            error: {
              code: "BAD_ORIGIN",
              message: "Request origin is not allowed",
            },
          });

  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    skip: () => Boolean(options.disableRateLimit),
  });
  const contactLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 5,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    skip: () => Boolean(options.disableRateLimit),
  });

  async function readSession(req, _res, next) {
    const token = parseCookies(req.headers.cookie).portfolio_session;
    if (!token) return next();
    const session = await db
      .prepare(
        `
      SELECT sessions.*, users.email FROM sessions JOIN users ON users.id = sessions.user_id
      WHERE token_hash = ? AND expires_at > ?
    `,
      )
      .get(hash(token), now());
    if (session) req.session = session;
    next();
  }
  app.use("/api/admin", readSession);
  app.use("/api", (_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });

  const requireAdmin = (req, res, next) =>
    req.session
      ? next()
      : res
          .status(401)
          .json({
            error: { code: "UNAUTHORIZED", message: "Sign in required" },
          });
  const requireCsrf = (req, res, next) => {
    if (
      !allowedOrigin(req) ||
      !req.session ||
      req.get("x-csrf-token") !== req.session.csrf_token
    ) {
      return res
        .status(403)
        .json({
          error: {
            code: "CSRF",
            message: "Security token is missing or invalid",
          },
        });
    }
    next();
  };

  app.get("/api/health", (_req, res) => res.json({ data: { ok: true } }));
  const sendPublicContent = (res, data) =>
    res.set(config.vercel ? "Vercel-CDN-Cache-Control" : "Netlify-CDN-Cache-Control", "public, s-maxage=60").json({ data });

  app.get("/api/settings", async (_req, res) =>
    sendPublicContent(res, await getSettings(db)),
  );
  app.get("/api/projects", async (req, res) => {
    const clauses = [];
    const values = [];
    if (typeof req.query.category === "string") {
      const taxonomy = await getArchiveTaxonomy(db);
      if (archiveCategories(taxonomy).includes(archiveCategory(req.query.category))) {
        const matches = archiveCategoriesFor(req.query.category, taxonomy);
        clauses.push(`category IN (${matches.map(() => "?").join(", ")})`);
        values.push(...matches);
      }
    }
    if (req.query.campaign === "true") clauses.push("campaign_highlight = 1");
    if (req.query.featured === "true") clauses.push("featured = 1");
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 100));
    const offset = Math.max(0, Number(req.query.offset) || 0);
    const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
    const rows = await db
      .prepare(
        `SELECT * FROM projects ${where} ORDER BY sort_order, created_at DESC LIMIT ? OFFSET ?`,
      )
      .all(...values, limit, offset);
    sendPublicContent(res, rows.map(projectJson));
  });
  app.get("/api/projects/:slug", async (req, res) => {
    const item = projectJson(
      await db.prepare("SELECT * FROM projects WHERE slug = ?").get(req.params.slug),
    );
    item
      ? sendPublicContent(res, item)
      : res
          .status(404)
          .json({ error: { code: "NOT_FOUND", message: "Project not found" } });
  });
  app.get("/api/posts", async (req, res) => {
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 100));
    const offset = Math.max(0, Number(req.query.offset) || 0);
    const rows = await db
      .prepare(
        "SELECT * FROM posts WHERE published = 1 ORDER BY published_at DESC LIMIT ? OFFSET ?",
      )
      .all(limit, offset);
    sendPublicContent(res, rows.map(postJson));
  });
  app.get("/api/posts/:slug", async (req, res) => {
    const item = postJson(
      await db
        .prepare("SELECT * FROM posts WHERE slug = ? AND published = 1")
        .get(req.params.slug),
    );
    item
      ? sendPublicContent(res, item)
      : res
          .status(404)
          .json({ error: { code: "NOT_FOUND", message: "Post not found" } });
  });
  app.post("/api/contact", contactLimiter, async (req, res) => {
    if (req.body?.website)
      return res.status(201).json({ data: { received: true } });
    const name = cleanText(req.body?.name, 100);
    const email = cleanText(req.body?.email, 200).toLowerCase();
    const projectType = cleanText(req.body?.projectType, 100);
    const message = cleanText(req.body?.message, 5000);
    const fields = {};
    if (!name) fields.name = "Name is required";
    if (!emailPattern.test(email)) fields.email = "Enter a valid email";
    if (!projectType) fields.projectType = "Project type is required";
    if (message.length < 10)
      fields.message = "Message must be at least 10 characters";
    if (Object.keys(fields).length)
      return res
        .status(422)
        .json({
          error: { code: "VALIDATION", message: "Check the form", fields },
        });
    await db.prepare(
      "INSERT INTO messages (name, email, project_type, message, created_at) VALUES (?, ?, ?, ?, ?)",
    ).run(name, email, projectType, message, now());
    res.status(201).json({ data: { received: true } });
  });

  app.post(
    "/api/admin/login",
    loginLimiter,
    requireOrigin,
    async (req, res) => {
      const email = cleanText(req.body?.email, 200).toLowerCase();
      const user = await db.prepare("SELECT * FROM users WHERE email = ?").get(email);
      const valid =
        user &&
        (await bcrypt.compare(
          String(req.body?.password || ""),
          user.password_hash,
        ));
      if (!valid)
        return res
          .status(401)
          .json({
            error: {
              code: "INVALID_LOGIN",
              message: "Email or password is incorrect",
            },
          });
      const token = crypto.randomBytes(32).toString("base64url");
      const csrfToken = crypto.randomBytes(24).toString("base64url");
      const expires = new Date(Date.now() + config.sessionDays * 86400000);
      await db.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(now());
      await db.prepare(
        "INSERT INTO sessions (token_hash, user_id, csrf_token, expires_at, created_at) VALUES (?, ?, ?, ?, ?)",
      ).run(hash(token), user.id, csrfToken, expires.toISOString(), now());
      res.cookie("portfolio_session", token, {
        httpOnly: true,
        sameSite: "strict",
        secure: config.production,
        path: "/",
        expires,
      });
      res.json({ data: { authenticated: true, email: user.email, csrfToken } });
    },
  );
  app.get("/api/admin/session", (req, res) => {
    if (!req.session) return res.json({ data: { authenticated: false } });
    res.json({
      data: {
        authenticated: true,
        email: req.session.email,
        csrfToken: req.session.csrf_token,
      },
    });
  });
  app.post("/api/admin/logout", requireAdmin, requireCsrf, async (req, res) => {
    await db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(
      req.session.token_hash,
    );
    res.clearCookie("portfolio_session", {
      httpOnly: true,
      sameSite: "strict",
      secure: config.production,
      path: "/",
    });
    res.json({ data: { authenticated: false } });
  });

  const admin = express.Router();
  admin.use(requireAdmin);
  admin.get("/dashboard", async (_req, res) =>
    res.json({
      data: {
        projects: (await db.prepare("SELECT COUNT(*) count FROM projects").get()).count,
        posts: (await db.prepare("SELECT COUNT(*) count FROM posts").get()).count,
        unreadMessages: (await db.prepare("SELECT COUNT(*) count FROM messages WHERE is_read = 0").get()).count,
      },
    }),
  );
  admin.get("/projects", async (_req, res) =>
    res.json({
      data: (await db
        .prepare("SELECT * FROM projects ORDER BY sort_order, created_at DESC")
        .all())
        .map(projectJson),
    }),
  );
  admin.post("/projects", requireCsrf, async (req, res) => {
    const { errors, value } = validateProject(req.body || {}, await getArchiveTaxonomy(db));
    if (Object.keys(errors).length)
      return res
        .status(422)
        .json({
          error: {
            code: "VALIDATION",
            message: "Check the form",
            fields: errors,
          },
        });
    const stamp = now();
    const slug = await uniqueSlug(db, "projects", value.title);
    const result = await db
      .prepare(
        `INSERT INTO projects
      (title, slug, category, youtube_id, external_video_url, custom_thumbnail, description, tools, credits, featured, campaign_highlight, duration, sort_order, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        value.title,
        slug,
        value.category,
        value.youtubeId,
        value.externalVideoUrl,
        value.customThumbnail || null,
        value.description,
        JSON.stringify(value.tools),
        value.credits,
        value.featured,
        value.campaignHighlight,
        value.duration,
        value.sortOrder,
        stamp,
        stamp,
      );
    const project = projectJson(
      await db
        .prepare("SELECT * FROM projects WHERE id = ?")
        .get(result.lastInsertRowid),
    );
    res.status(201).json({ data: project });
  });
  admin.put("/projects/:id", requireCsrf, async (req, res) => {
    if (!(await db.prepare("SELECT id FROM projects WHERE id = ?").get(req.params.id)))
      return res
        .status(404)
        .json({ error: { code: "NOT_FOUND", message: "Project not found" } });
    const { errors, value } = validateProject(req.body || {}, await getArchiveTaxonomy(db));
    if (Object.keys(errors).length)
      return res
        .status(422)
        .json({
          error: {
            code: "VALIDATION",
            message: "Check the form",
            fields: errors,
          },
        });
    const slug = await uniqueSlug(db, "projects", value.title, req.params.id);
    await db.prepare(
      `UPDATE projects SET title=?, slug=?, category=?, youtube_id=?, external_video_url=?, custom_thumbnail=?, description=?, tools=?, credits=?, featured=?, campaign_highlight=?, duration=?, sort_order=?, updated_at=? WHERE id=?`,
    ).run(
      value.title,
      slug,
      value.category,
      value.youtubeId,
      value.externalVideoUrl,
      value.customThumbnail || null,
      value.description,
      JSON.stringify(value.tools),
      value.credits,
      value.featured,
      value.campaignHighlight,
      value.duration,
      value.sortOrder,
      now(),
      req.params.id,
    );
    const project = projectJson(
      await db.prepare("SELECT * FROM projects WHERE id = ?").get(req.params.id),
    );
    res.json({ data: project });
  });
  admin.delete("/projects/:id", requireCsrf, async (req, res) => {
    const result = await db
      .prepare("DELETE FROM projects WHERE id = ?")
      .run(req.params.id);
    if (!result.changes)
      return res
        .status(404)
        .json({ error: { code: "NOT_FOUND", message: "Project not found" } });
    res.json({ data: { deleted: true } });
  });

  admin.get("/posts", async (_req, res) =>
    res.json({
      data: (await db
        .prepare("SELECT * FROM posts ORDER BY created_at DESC")
        .all())
        .map(postJson),
    }),
  );
  admin.post("/posts", requireCsrf, async (req, res) => {
    const { errors, value } = validatePost(req.body || {});
    if (Object.keys(errors).length)
      return res
        .status(422)
        .json({
          error: {
            code: "VALIDATION",
            message: "Check the form",
            fields: errors,
          },
        });
    const stamp = now();
    const result = await db
      .prepare(
        `INSERT INTO posts (title, slug, cover_image, body, published, published_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        value.title,
        await uniqueSlug(db, "posts", value.title),
        value.coverImage || null,
        value.body,
        value.published,
        value.published ? stamp : null,
        stamp,
        stamp,
      );
    const post = postJson(
      await db
        .prepare("SELECT * FROM posts WHERE id = ?")
        .get(result.lastInsertRowid),
    );
    res.status(201).json({ data: post });
  });
  admin.put("/posts/:id", requireCsrf, async (req, res) => {
    const existing = await db
      .prepare("SELECT * FROM posts WHERE id = ?")
      .get(req.params.id);
    if (!existing)
      return res
        .status(404)
        .json({ error: { code: "NOT_FOUND", message: "Post not found" } });
    const { errors, value } = validatePost(req.body || {});
    if (Object.keys(errors).length)
      return res
        .status(422)
        .json({
          error: {
            code: "VALIDATION",
            message: "Check the form",
            fields: errors,
          },
        });
    const publishedAt = value.published ? existing.published_at || now() : null;
    await db.prepare(
      "UPDATE posts SET title=?, slug=?, cover_image=?, body=?, published=?, published_at=?, updated_at=? WHERE id=?",
    ).run(
      value.title,
      await uniqueSlug(db, "posts", value.title, req.params.id),
      value.coverImage || null,
      value.body,
      value.published,
      publishedAt,
      now(),
      req.params.id,
    );
    const post = postJson(
      await db.prepare("SELECT * FROM posts WHERE id = ?").get(req.params.id),
    );
    res.json({ data: post });
  });
  admin.delete("/posts/:id", requireCsrf, async (req, res) => {
    const result = await db
      .prepare("DELETE FROM posts WHERE id = ?")
      .run(req.params.id);
    if (!result.changes)
      return res
        .status(404)
        .json({ error: { code: "NOT_FOUND", message: "Post not found" } });
    res.json({ data: { deleted: true } });
  });

  admin.get("/settings", async (_req, res) => res.json({ data: await getSettings(db) }));
  async function changeArchiveCategory(req, res) {
    const revision = await db.prepare("SELECT value FROM settings WHERE key = ?").get(archiveTaxonomyKey);
    const { archiveTaxonomy: taxonomy, archiveCovers } = await getSettings(db);
    const covers = { ...archiveCovers };
    const current = req.params.name;
    const deleting = req.method === "DELETE";
    const name = deleting ? "" : cleanText(req.body?.name).replace(/\s+/g, " ");
    const group = current && Object.keys(taxonomy).find((key) => key === current || taxonomy[key].includes(current));
    const fail = (status, code, message) => res.status(status).json({ error: { code, message } });
    if (current && !group) return fail(404, "NOT_FOUND", "Category not found.");
    const parent = group ? (current === group ? "" : group) : cleanText(req.body?.parent);
    const reserved = [...archiveCategories(taxonomy).filter((label) => label !== current),
      ...Object.keys(legacyCategories), "All", "All work", "Campaign Highlights", "__proto__", "constructor", "prototype"];
    if (!deleting && (!name || name.length > 40 ||
        reserved.some((label) => label.toLowerCase() === name.toLowerCase()) ||
        (parent && !Object.hasOwn(taxonomy, parent)))) {
      return fail(422, "VALIDATION", "Use a unique name of up to 40 characters and an existing parent category.");
    }

    const statements = [];
    if (current) {
      const aliases = [current, ...Object.keys(legacyCategories).filter((key) => legacyCategories[key] === current)];
      const placeholders = aliases.map(() => "?").join(", ");
      if (deleting) {
        if (current === group && taxonomy[group].length)
          return fail(409, "CONFLICT", "Delete the subcategories before deleting this category.");
        const project = await db.prepare(`SELECT id FROM projects WHERE category IN (${placeholders}) LIMIT 1`).get(...aliases);
        if (project) return fail(409, "CONFLICT", "Move the projects in this category to another category before deleting it.");
      } else if (current !== name) {
        statements.push([`UPDATE projects SET category = ?, updated_at = ? WHERE category IN (${placeholders})`, name, now(), ...aliases]);
      }
    }

    let updated = taxonomy;
    if (parent) {
      const children = taxonomy[parent];
      updated[parent] = deleting ? children.filter((child) => child !== current) :
        current ? children.map((child) => child === current ? name : child) : [...children, name];
    } else if (current) {
      updated = Object.fromEntries(Object.entries(taxonomy)
        .filter(([key]) => !deleting || key !== current)
        .map(([key, children]) => [key === current ? name : key, children]));
      if (current !== name && Object.hasOwn(covers, current)) {
        if (!deleting) covers[name] = covers[current];
        delete covers[current];
      }
    } else updated[name] = [];

    const taxonomyValue = JSON.stringify(updated);
    const revisionWrite = revision
      ? ["UPDATE settings SET value = ? WHERE key = ? AND value = ?", taxonomyValue, archiveTaxonomyKey, revision.value]
      : ["INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO NOTHING", archiveTaxonomyKey, taxonomyValue];
    statements.push(["INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value",
      "archiveCovers", JSON.stringify(covers)]);
    const changed = db.writeBatch ? await db.writeBatch(revisionWrite, statements) : db.transaction(() => {
      const [check, ...args] = revisionWrite;
      if (!db.prepare(check).run(...args).changes) return false;
      for (const [sql, ...values] of statements) db.prepare(sql).run(...values);
      return true;
    })();
    if (!changed) return fail(409, "CONFLICT", "Categories changed in another session. Refresh and try again.");
    res.status(current ? 200 : 201).json({ data: updated });
  }

  admin.post("/settings/archive-categories", requireCsrf, changeArchiveCategory);
  admin.put("/settings/archive-categories/:name", requireCsrf, changeArchiveCategory);
  admin.delete("/settings/archive-categories/:name", requireCsrf, changeArchiveCategory);
  admin.put("/settings", requireCsrf, async (req, res) => {
    const current = await getSettings(db);
    const errors = validateSettings(req.body || {}, current);
    if (Object.keys(errors).length)
      return res
        .status(422)
        .json({
          error: {
            code: "VALIDATION",
            message: "Check the settings form",
            fields: errors,
          },
        });
    const settings = await saveSettings(
      db,
      sanitizeSettings(req.body || {}, current),
    );
    res.json({ data: settings });
  });
  admin.get("/messages", async (_req, res) =>
    res.json({
      data: (await db
        .prepare("SELECT * FROM messages ORDER BY created_at DESC")
        .all())
        .map(messageJson),
    }),
  );
  admin.patch("/messages/:id", requireCsrf, async (req, res) => {
    const result = await db
      .prepare("UPDATE messages SET is_read = ? WHERE id = ?")
      .run(req.body?.isRead ? 1 : 0, req.params.id);
    if (!result.changes)
      return res
        .status(404)
        .json({ error: { code: "NOT_FOUND", message: "Message not found" } });
    res.json({
      data: messageJson(
        await db.prepare("SELECT * FROM messages WHERE id = ?").get(req.params.id),
      ),
    });
  });
  admin.delete("/messages/:id", requireCsrf, async (req, res) => {
    const result = await db
      .prepare("DELETE FROM messages WHERE id = ?")
      .run(req.params.id);
    result.changes
      ? res.json({ data: { deleted: true } })
      : res
          .status(404)
          .json({ error: { code: "NOT_FOUND", message: "Message not found" } });
  });

  const uploadLimit = config.uploadLimit ?? 10 * 1024 * 1024;
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: uploadLimit, files: 1 },
  });
  admin.post(
    "/upload",
    requireCsrf,
    upload.single("image"),
    async (req, res, next) => {
      try {
        if (!req.file)
          return res
            .status(422)
            .json({
              error: { code: "VALIDATION", message: "Choose an image" },
            });
        const allowed = {
          jpeg: "image/jpeg",
          png: "image/png",
          webp: "image/webp",
        };
        if (!Object.values(allowed).includes(req.file.mimetype)) {
          return res
            .status(415)
            .json({
              error: {
                code: "UNSUPPORTED_MEDIA",
                message: "Use a genuine JPEG, PNG, or WebP image",
              },
            });
        }
        const image = sharp(req.file.buffer, { failOn: "warning", limitInputPixels: 40_000_000 });
        let metadata;
        try {
          metadata = await image.metadata();
        } catch {
          return res
            .status(415)
            .json({
              error: {
                code: "UNSUPPORTED_MEDIA",
                message: "Use a genuine JPEG, PNG, or WebP image",
              },
            });
        }
        if (
          !allowed[metadata.format] ||
          allowed[metadata.format] !== req.file.mimetype
        ) {
          return res
            .status(415)
            .json({
              error: {
                code: "UNSUPPORTED_MEDIA",
                message: "Use a genuine JPEG, PNG, or WebP image",
              },
            });
        }
        const filename = `${crypto.randomUUID()}.webp`;
        const { info, data } = await optimizeImage(image);
        if (options.blobStore) {
          await options.blobStore.set(filename, data, { metadata: { contentType: "image/webp" } });
        } else {
          await fs.promises.writeFile(path.join(config.uploadDir, filename), data);
        }
        res
          .status(201)
          .json({
            data: {
              url: `/uploads/${filename}`,
              mimeType: "image/webp",
              width: info.width,
              height: info.height,
              size: info.size,
            },
          });
      } catch (error) {
        next(error);
      }
    },
  );
  if (options.blobStore?.delete && config.vercel) {
    admin.delete("/uploads/:filename", requireCsrf, async (req, res) => {
      const asset = `/uploads/${req.params.filename}`;
      if (!assetPattern.test(asset)) return res.sendStatus(404);
      const reference = await db.prepare(`
        SELECT 1 FROM projects WHERE custom_thumbnail = ?
        UNION ALL SELECT 1 FROM posts WHERE cover_image = ?
        UNION ALL SELECT 1 FROM settings WHERE value LIKE ?
        LIMIT 1
      `).get(asset, asset, `%${JSON.stringify(asset)}%`);
      if (reference) {
        return res.status(409).json({
          error: { code: "IMAGE_IN_USE", message: "Remove this image from its projects, posts, and settings before deleting it" },
        });
      }
      await options.blobStore.delete(req.params.filename);
      res.status(204).end();
    });
  }
  app.use("/api/admin", admin);

  app.use("/api", (_req, res) =>
    res
      .status(404)
      .json({
        error: { code: "NOT_FOUND", message: "API endpoint not found" },
      }),
  );

  app.use((error, _req, res, _next) => {
    if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE")
      return res
        .status(413)
        .json({
          error: {
            code: "FILE_TOO_LARGE",
            message: `Images must be ${uploadLimit / (1024 * 1024)} MB or smaller`,
          },
        });
    if (error instanceof multer.MulterError)
      return res
        .status(422)
        .json({ error: { code: "UPLOAD_ERROR", message: error.message } });
    console.error(error);
    res
      .status(500)
      .json({
        error: { code: "SERVER_ERROR", message: "Something went wrong" },
      });
  });
  return app;
}

export { defaultSettings };
