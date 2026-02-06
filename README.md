# XOXOXOO Site v1 (Full deployable)

This repo is a **legit video site scaffold** (no content included).

## Stack

- **Web**: Next.js (dark + gold theme)
- **API**: Node.js + Fastify + Prisma
- **DB**: MySQL 8
- **Cache/Rate-limit store**: Redis
- **Reverse proxy + HTTPS**: Caddy

Key features:

- Home page: banner (featured) + latest + trending
- Watch page: HLS playback + **trial countdown** + customer-service link when blocked
- Login / Register
- Admin web UI (no curl required):
  - multi-admin management (SUPERADMIN only)
  - video CRUD (create/update/publish/unpublish/set featured)
  - user search + VIP override grant/revoke
- Security:
  - user passwords: **bcrypt**
  - cookie sessions for **users + admins**
  - basic CSRF (session token + `x-csrf-token` header)
  - input validation (zod)
  - rate limiting
  - audit logs

---

## Local dev

### 1) Start MySQL + Redis

```bash
docker compose -f docker-compose.dev.yml up -d
```

### 2) API

```bash
cd apps/api
cp .env.example .env
npm i
npx prisma generate
npx prisma migrate dev --name init
npm run seed   # creates initial SUPERADMIN (ADMIN_SEED_USER / ADMIN_SEED_PASS)
npm run dev
```

API: <http://127.0.0.1:8080/health>

### 3) Web

```bash
cd ../web
cp .env.local.example .env.local
npm i
npm run dev
```

Web: <http://127.0.0.1:3000>

---

## Production deploy (EC2 Ubuntu 22.04) for:

- Web: `https://xoxoxoo.vip`
- Admin: `https://admin.xoxoxoo.vip`
- API: `https://api.xoxoxoo.vip`

### 0) Prerequisites

- Point DNS:
  - `A xoxoxoo.vip` → your EC2 public IPv4
  - `A www.xoxoxoo.vip` → your EC2 public IPv4
  - `A admin.xoxoxoo.vip` → your EC2 public IPv4
  - `A api.xoxoxoo.vip` → your EC2 public IPv4
- Open Security Group inbound:
  - 80/tcp
  - 443/tcp
  - (SSH 22/tcp)

### 1) Install Docker

```bash
sudo apt update
sudo apt -y install ca-certificates curl git

# Docker
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER
newgrp docker

# Docker Compose plugin is included in modern Docker installs
docker compose version
```

### 2) Upload repo to server

Option A: Git clone

```bash
git clone <YOUR_REPO_URL> xoxoxoo
cd xoxoxoo
```

### 3) Configure environment

```bash
cp .env.example .env
nano .env
```

Set at least:

- `CADDY_EMAIL` (for Let’s Encrypt)
- `MYSQL_ROOT_PASSWORD`, `MYSQL_PASSWORD`
- `SESSION_SECRET` (32+ chars)
- `CS_LINK` (your support URL)

### 4) Build & start

```bash
docker compose up -d --build
```

### 5) Run DB migrations + seed first admin

```bash
docker compose exec api npx prisma migrate deploy

# Seed initial SUPERADMIN
# (uses apps/api/.env inside container via env vars; easiest is to run with overrides)
docker compose exec -e ADMIN_SEED_USER=admin -e ADMIN_SEED_PASS='CHANGE_ME_STRONG' api node src/seed.js
```

### 6) Visit

- Web: `https://xoxoxoo.vip`
- Admin UI: `https://admin.xoxoxoo.vip` (or `https://xoxoxoo.vip/admin`)
- API health: `https://api.xoxoxoo.vip/health`

---

## Notes

### Sessions / CSRF

- API uses cookie sessions.
- For `POST/PUT/DELETE` requests (except login/register), the client must send `x-csrf-token`.
- Web UI handles this automatically.

### HLS

- `Video.hlsPath` is stored as a URL/path to an HLS manifest (e.g. `https://cdn.example.com/hls/<id>/master.m3u8`).
- This scaffold does **not** include or upload any media.

---

## Repo hygiene

- `.next/` and `.DS_Store` are ignored.
- Deliverable zip can be found in `workspace/out` when packaged.
# XOXO
