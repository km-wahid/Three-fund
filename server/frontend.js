import fs from "node:fs";
import path from "node:path";
import express from "express";
import { injectMeta, pageMeta } from "./seo.js";

export function attachProductionFrontend(app, db, { dist, template = fs.readFileSync(path.join(dist, "index.html"), "utf8"), publicUrl = "", vercel = false }) {
  if (dist) app.use(express.static(dist, { index: false }));
  app.use(async (req, res, next) => {
    if (req.path.startsWith("/api/") || req.path.startsWith("/uploads/"))
      return next();
    const baseUrl = publicUrl || `${req.protocol}://${req.get("host")}`;
    const meta = await pageMeta(db, req.path, baseUrl);
    if (req.path.startsWith("/studio-admin"))
      res.set("X-Robots-Tag", "noindex, nofollow");
    if (vercel && meta.status === 200 && meta.robots === "index, follow") {
      res.set("Vercel-CDN-Cache-Control", "public, s-maxage=60");
    }
    res
      .status(meta.status)
      .type("html")
      .send(injectMeta(template, meta, req.path, baseUrl));
  });
}
