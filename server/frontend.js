import fs from "node:fs";
import path from "node:path";
import express from "express";
import { injectMeta, pageMeta } from "./seo.js";

export function attachProductionFrontend(app, db, { dist, publicUrl = "" }) {
  const template = fs.readFileSync(path.join(dist, "index.html"), "utf8");
  app.use(express.static(dist, { index: false }));
  app.use(async (req, res, next) => {
    if (req.path.startsWith("/api/") || req.path.startsWith("/uploads/"))
      return next();
    const baseUrl = publicUrl || `${req.protocol}://${req.get("host")}`;
    const meta = await pageMeta(db, req.path, baseUrl);
    if (req.path.startsWith("/studio-admin"))
      res.set("X-Robots-Tag", "noindex, nofollow");
    res
      .status(meta.status)
      .type("html")
      .send(injectMeta(template, meta, req.path, baseUrl));
  });
}
