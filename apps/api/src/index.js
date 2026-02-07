import "dotenv/config";
import Fastify from "fastify";
import cors from "@fastify/cors";
import secureSession from "@fastify/secure-session";
import rateLimit from "@fastify/rate-limit";
import Redis from "ioredis";
import { PrismaClient } from "@prisma/client";
import { z } from "zod";
import bcrypt from "bcryptjs";

import { isVip } from "./vip.js";
import { canWatchNow, addWatchSeconds, getSecondsUsedToday } from "./usage.js";

const app = Fastify({ logger: true });
const prisma = new PrismaClient();

const redis = new Redis(process.env.REDIS_URL);

const TRIAL = Number(process.env.TRIAL_SECONDS_PER_DAY || "3600");
const CS_LINK = process.env.CS_LINK || "https://t.me/";
const COOKIE_TTL = Number(process.env.COOKIE_TTL_SECONDS || "600");

const SESSION_SECRET = process.env.SESSION_SECRET || "change_me_please_32_chars_minimum_change_me";

await app.register(secureSession, {
  secret: SESSION_SECRET,
  salt: "mlsyq",
  cookieName: "sid",
  cookie: {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production"
  }
});

await app.register(cors, {
  origin: (origin, cb) => {
    const allowed = (process.env.CORS_ORIGIN || "").split(",").map((s) => s.trim()).filter(Boolean);
    if (!origin) return cb(null, true);
    if (!allowed.length) return cb(null, true);
    if (allowed.includes(origin)) return cb(null, true);
    return cb(null, false);
  },
  credentials: true
});

await app.register(rateLimit, {
  global: false,
  redis,
  max: 120,
  timeWindow: "1 minute"
});

function requireUserSession(req) {
  const userId = req.session.get("userId");
  const username = req.session.get("username");
  if (!userId || !username) throw app.httpErrors.unauthorized("not logged in");
  return { userId, username };
}

function requireAdminSession(req) {
  const adminId = req.session.get("adminId");
  const adminUsername = req.session.get("adminUsername");
  const adminRole = req.session.get("adminRole");
  if (!adminId || !adminUsername) throw app.httpErrors.unauthorized("admin not logged in");
  return { adminId, adminUsername, adminRole: adminRole || "ADMIN" };
}

function ensureCsrf(req) {
  let token = req.session.get("csrf");
  if (!token) {
    token = cryptoRandom();
    req.session.set("csrf", token);
  }
  return token;
}

function cryptoRandom() {
  // small helper to avoid adding a new dependency
  return Array.from(crypto.getRandomValues(new Uint8Array(24)))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

// Node 20 has WebCrypto
import crypto from "node:crypto";

app.addHook("preHandler", async (req) => {
  // Basic CSRF: require header for state-changing requests that use cookies
  const method = req.method.toUpperCase();
  if (["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
    const url = req.url || "";
    const exempt = url.startsWith("/health") || url.startsWith("/csrf") || url.startsWith("/auth/login") || url.startsWith("/auth/register") || url.startsWith("/admin/login");
    if (!exempt) {
      const sessionToken = req.session.get("csrf");
      const headerToken = req.headers["x-csrf-token"];
      if (!sessionToken || !headerToken || headerToken !== sessionToken) {
        throw app.httpErrors.forbidden("csrf");
      }
    }
  }
});

app.get("/health", async () => ({ ok: true }));

app.get("/csrf", async (req) => {
  const token = ensureCsrf(req);
  return { csrfToken: token };
});

// ---- User auth (cookie session) ----
app.post("/auth/register", { config: { rateLimit: { max: 20, timeWindow: "1 minute" } } }, async (req) => {
  const body = z.object({ username: z.string().min(3).max(32), password: z.string().min(8).max(72) }).parse(req.body);
  const hash = await bcrypt.hash(body.password, 10);

  const user = await prisma.user.create({
    data: { username: body.username, passwordHash: hash }
  }).catch((e) => {
    if (String(e).includes("Unique")) throw app.httpErrors.conflict("username taken");
    throw e;
  });

  req.session.set("userId", user.id);
  req.session.set("username", user.username);
  ensureCsrf(req);

  await prisma.auditLog.create({ data: { actor: user.username, action: "USER_REGISTER" } });
  return { ok: true, user: { id: user.id, username: user.username } };
});

app.post("/auth/login", { config: { rateLimit: { max: 30, timeWindow: "1 minute" } } }, async (req) => {
  const body = z.object({ username: z.string().min(1).max(64), password: z.string().min(1).max(72) }).parse(req.body);
  const user = await prisma.user.findUnique({ where: { username: body.username }, include: { vip: true } });
  if (!user || user.status !== "ACTIVE") throw app.httpErrors.unauthorized("bad credentials");

  const ok = await bcrypt.compare(body.password, user.passwordHash);
  if (!ok) throw app.httpErrors.unauthorized("bad credentials");

  req.session.set("userId", user.id);
  req.session.set("username", user.username);
  ensureCsrf(req);

  await prisma.auditLog.create({ data: { actor: user.username, action: "USER_LOGIN" } });

  return { ok: true, user: { id: user.id, username: user.username }, vipUntil: user.vip?.vipUntil ?? null };
});

app.post("/auth/logout", async (req) => {
  const username = req.session.get("username") || "unknown";
  req.session.delete();
  await prisma.auditLog.create({ data: { actor: username, action: "USER_LOGOUT" } });
  return { ok: true };
});

app.get("/auth/me", async (req) => {
  const userId = req.session.get("userId");
  const username = req.session.get("username");
  if (!userId || !username) return { ok: true, user: null };
  const vip = await prisma.userVip.findUnique({ where: { userId } });
  return { ok: true, user: { id: userId, username }, vipUntil: vip?.vipUntil ?? null };
});

// ---- Public videos ----
app.get("/videos", async () => {
  const items = await prisma.video.findMany({
    where: { status: "PUBLISHED" },
    orderBy: { publishedAt: "desc" },
    take: 100
  });
  return { items };
});

app.get("/videos/featured", async () => {
  const item = await prisma.video.findFirst({
    where: { status: "PUBLISHED", featured: true },
    orderBy: { publishedAt: "desc" }
  });
  return { item };
});

app.get("/videos/latest", async () => {
  const items = await prisma.video.findMany({
    where: { status: "PUBLISHED" },
    orderBy: { publishedAt: "desc" },
    take: 24
  });
  return { items };
});

app.get("/videos/trending", async () => {
  const items = await prisma.video.findMany({
    where: { status: "PUBLISHED" },
    orderBy: [{ views: "desc" }, { publishedAt: "desc" }],
    take: 24
  });
  return { items };
});

app.get("/videos/:id", async (req) => {
  const { id } = req.params;
  const item = await prisma.video.findUnique({ where: { id } });
  if (!item || item.status !== "PUBLISHED") return app.httpErrors.notFound();
  return { item };
});

app.post("/videos/:id/view", async (req) => {
  const { id } = req.params;
  const item = await prisma.video.findUnique({ where: { id } });
  if (!item || item.status !== "PUBLISHED") return app.httpErrors.notFound();
  await prisma.video.update({ where: { id }, data: { views: { increment: 1 } } });
  return { ok: true };
});

// ---- Playback authorization ----
app.post("/play-token", async (req) => {
  const body = z.object({ videoId: z.string() }).parse(req.body);
  const userId = req.session.get("userId");
  if (!userId) {
    return { allow: false, reason: "LOGIN_REQUIRED", csLink: CS_LINK };
  }

  const vip = await isVip(prisma, userId);
  if (vip) {
    return { allow: true, mode: "VIP", cookieTtl: COOKIE_TTL };
  }

  const used = await getSecondsUsedToday(prisma, userId);
  const remaining = Math.max(0, TRIAL - used);
  const ok = remaining > 0;
  if (!ok) {
    return { allow: false, reason: "TRIAL_EXHAUSTED", csLink: CS_LINK, trialSecondsPerDay: TRIAL, remainingSeconds: 0 };
  }

  return { allow: true, mode: "TRIAL", trialSecondsPerDay: TRIAL, remainingSeconds: remaining, cookieTtl: COOKIE_TTL };
});

app.post("/watch/heartbeat", async (req) => {
  const body = z.object({ seconds: z.number().int().min(5).max(120) }).parse(req.body);
  const { userId } = requireUserSession(req);

  const vip = await isVip(prisma, userId);
  if (vip) return { ok: true, vip: true };

  // Enforce trial strictly: once exhausted, stop granting access immediately.
  // Client should pause playback when exhausted=true.
  await addWatchSeconds(prisma, userId, body.seconds);
  const used = await getSecondsUsedToday(prisma, userId);
  const remainingSeconds = Math.max(0, TRIAL - used);

  return { ok: true, vip: false, remainingSeconds, exhausted: remainingSeconds <= 0 };
});

// ---- Admin auth + admin APIs ----
app.post("/admin/login", { config: { rateLimit: { max: 30, timeWindow: "1 minute" } } }, async (req) => {
  const body = z.object({ username: z.string(), password: z.string() }).parse(req.body);
  const admin = await prisma.adminUser.findUnique({ where: { username: body.username } });
  if (!admin || admin.status !== "ACTIVE") throw app.httpErrors.unauthorized("bad credentials");

  const ok = await bcrypt.compare(body.password, admin.passwordHash);
  if (!ok) throw app.httpErrors.unauthorized("bad credentials");

  req.session.set("adminId", admin.id);
  req.session.set("adminUsername", admin.username);
  req.session.set("adminRole", admin.role);
  ensureCsrf(req);

  await prisma.auditLog.create({ data: { actor: admin.username, action: "ADMIN_LOGIN" } });
  return { ok: true, admin: { username: admin.username, role: admin.role } };
});

app.post("/admin/logout", async (req) => {
  const adminUsername = req.session.get("adminUsername") || "unknown";
  req.session.set("adminId", null);
  req.session.set("adminUsername", null);
  req.session.set("adminRole", null);
  await prisma.auditLog.create({ data: { actor: adminUsername, action: "ADMIN_LOGOUT" } });
  return { ok: true };
});

app.get("/admin/me", async (req) => {
  const adminId = req.session.get("adminId");
  const adminUsername = req.session.get("adminUsername");
  const adminRole = req.session.get("adminRole");
  if (!adminId || !adminUsername) return { ok: true, admin: null };
  return { ok: true, admin: { id: adminId, username: adminUsername, role: adminRole || "ADMIN" } };
});

function requireSuperAdmin(req) {
  const { adminRole } = requireAdminSession(req);
  if (adminRole !== "SUPERADMIN") throw app.httpErrors.forbidden("superadmin required");
}

// Admin users CRUD
app.get("/admin/admin-users", async (req) => {
  requireAdminSession(req);
  const items = await prisma.adminUser.findMany({ orderBy: { createdAt: "desc" } });
  return { items: items.map((a) => ({ id: a.id, username: a.username, role: a.role, status: a.status, createdAt: a.createdAt })) };
});

app.post("/admin/admin-users", async (req) => {
  requireSuperAdmin(req);
  const { adminUsername } = requireAdminSession(req);
  const body = z.object({ username: z.string().min(3).max(32), password: z.string().min(10).max(72), role: z.enum(["ADMIN", "SUPERADMIN"]).optional() }).parse(req.body);

  const hash = await bcrypt.hash(body.password, 10);
  const created = await prisma.adminUser.create({
    data: { username: body.username, passwordHash: hash, role: body.role || "ADMIN" }
  }).catch((e) => {
    if (String(e).includes("Unique")) throw app.httpErrors.conflict("username taken");
    throw e;
  });

  await prisma.auditLog.create({ data: { actor: adminUsername, action: "CREATE_ADMIN", target: created.username } });
  return { ok: true, admin: { id: created.id, username: created.username, role: created.role, status: created.status } };
});

app.post("/admin/admin-users/:id/status", async (req) => {
  requireSuperAdmin(req);
  const { adminUsername } = requireAdminSession(req);
  const { id } = req.params;
  const body = z.object({ status: z.enum(["ACTIVE", "DISABLED"]) }).parse(req.body);
  const updated = await prisma.adminUser.update({ where: { id }, data: { status: body.status } });
  await prisma.auditLog.create({ data: { actor: adminUsername, action: "SET_ADMIN_STATUS", target: updated.username, detail: body.status } });
  return { ok: true };
});

// Users list/search
app.get("/admin/users", async (req) => {
  requireAdminSession(req);
  const q = String(req.query?.q || "").trim();
  const items = await prisma.user.findMany({
    where: q ? { username: { contains: q } } : undefined,
    orderBy: { createdAt: "desc" },
    take: 200,
    include: { vip: true }
  });
  return {
    items: items.map((u) => ({
      id: u.id,
      username: u.username,
      status: u.status,
      createdAt: u.createdAt,
      vipUntil: u.vip?.vipUntil ?? null,
      vipPlan: u.vip?.plan ?? null,
      vipGrantedBy: u.vip?.grantedBy ?? null
    }))
  };
});

// VIP override grant/revoke
app.post("/admin/grant-vip", async (req) => {
  const { adminUsername } = requireAdminSession(req);
  const body = z.object({
    username: z.string(),
    months: z.number().int().min(1).max(24),
    note: z.string().max(500).optional()
  }).parse(req.body);

  const user = await prisma.user.findUnique({ where: { username: body.username } });
  if (!user) return app.httpErrors.notFound("user not found");

  const base = new Date();
  const vipUntil = new Date(base);
  vipUntil.setUTCMonth(vipUntil.getUTCMonth() + body.months);

  await prisma.userVip.upsert({
    where: { userId: user.id },
    create: { userId: user.id, vipUntil, plan: "MONTH", note: body.note, grantedBy: adminUsername },
    update: { vipUntil, plan: "MONTH", note: body.note, grantedBy: adminUsername }
  });

  await prisma.auditLog.create({
    data: {
      actor: adminUsername,
      action: "GRANT_VIP_OVERRIDE",
      target: user.username,
      detail: JSON.stringify({ months: body.months, vipUntil: vipUntil.toISOString(), note: body.note || null })
    }
  });

  return { ok: true, vipUntil };
});

app.post("/admin/revoke-vip", async (req) => {
  const { adminUsername } = requireAdminSession(req);
  const body = z.object({ username: z.string(), note: z.string().max(500).optional() }).parse(req.body);
  const user = await prisma.user.findUnique({ where: { username: body.username } });
  if (!user) return app.httpErrors.notFound("user not found");

  await prisma.userVip.delete({ where: { userId: user.id } }).catch(() => {});

  await prisma.auditLog.create({
    data: {
      actor: adminUsername,
      action: "REVOKE_VIP",
      target: user.username,
      detail: body.note || null
    }
  });

  return { ok: true };
});

// Video CRUD
app.get("/admin/videos", async (req) => {
  requireAdminSession(req);
  const status = String(req.query?.status || "").trim();
  const where = status ? { status } : undefined;
  const items = await prisma.video.findMany({ where, orderBy: { createdAt: "desc" }, take: 300 });
  return { items };
});

app.post("/admin/videos", async (req) => {
  const { adminUsername } = requireAdminSession(req);
  const body = z.object({
    title: z.string().min(1).max(200),
    description: z.string().max(2000).optional(),
    tags: z.string().max(500).optional(),
    coverUrl: z.string().url().optional(),
    hlsPath: z.string().min(1).max(2000).optional(),
    durationS: z.number().int().positive().optional(),
    featured: z.boolean().optional()
  }).parse(req.body);

  if (body.featured) {
    await prisma.video.updateMany({ data: { featured: false }, where: { featured: true } });
  }

  const v = await prisma.video.create({
    data: {
      title: body.title,
      description: body.description,
      tags: body.tags,
      coverUrl: body.coverUrl,
      hlsPath: body.hlsPath,
      durationS: body.durationS,
      featured: body.featured ?? false,
      status: "DRAFT"
    }
  });

  await prisma.auditLog.create({ data: { actor: adminUsername, action: "CREATE_VIDEO", target: v.id, detail: v.title } });
  return { ok: true, video: v };
});

app.put("/admin/videos/:id", async (req) => {
  const { adminUsername } = requireAdminSession(req);
  const { id } = req.params;
  const body = z.object({
    title: z.string().min(1).max(200).optional(),
    description: z.string().max(2000).nullable().optional(),
    tags: z.string().max(500).nullable().optional(),
    coverUrl: z.string().url().nullable().optional(),
    hlsPath: z.string().min(1).max(2000).nullable().optional(),
    durationS: z.number().int().positive().nullable().optional(),
    featured: z.boolean().optional()
  }).parse(req.body);

  if (body.featured) {
    await prisma.video.updateMany({ data: { featured: false }, where: { featured: true } });
  }

  const v = await prisma.video.update({ where: { id }, data: body });
  await prisma.auditLog.create({ data: { actor: adminUsername, action: "UPDATE_VIDEO", target: v.id, detail: v.title } });
  return { ok: true, video: v };
});

app.post("/admin/videos/:id/publish", async (req) => {
  const { adminUsername } = requireAdminSession(req);
  const { id } = req.params;
  const v = await prisma.video.update({ where: { id }, data: { status: "PUBLISHED", publishedAt: new Date() } });
  await prisma.auditLog.create({ data: { actor: adminUsername, action: "PUBLISH_VIDEO", target: v.id, detail: v.title } });
  return { ok: true };
});

app.post("/admin/videos/:id/unpublish", async (req) => {
  const { adminUsername } = requireAdminSession(req);
  const { id } = req.params;
  const v = await prisma.video.update({ where: { id }, data: { status: "DRAFT", featured: false } });
  await prisma.auditLog.create({ data: { actor: adminUsername, action: "UNPUBLISH_VIDEO", target: v.id, detail: v.title } });
  return { ok: true };
});

app.post("/admin/set-featured", async (req) => {
  const { adminUsername } = requireAdminSession(req);
  const body = z.object({ videoId: z.string() }).parse(req.body);
  await prisma.video.updateMany({ data: { featured: false }, where: { featured: true } });
  const v = await prisma.video.update({ where: { id: body.videoId }, data: { featured: true } });
  await prisma.auditLog.create({ data: { actor: adminUsername, action: "SET_FEATURED", target: v.id, detail: v.title } });
  return { ok: true };
});

app.get("/admin/audit-log", async (req) => {
  requireAdminSession(req);
  const items = await prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 200 });
  return { items };
});

const port = Number(process.env.PORT || "8080");
app.listen({ port, host: "0.0.0.0" }).catch((err) => {
  app.log.error(err);
  process.exit(1);
});
