import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const username = process.env.ADMIN_SEED_USER || "admin";
const pass = process.env.ADMIN_SEED_PASS || "change_me";

const hash = await bcrypt.hash(pass, 10);

const existing = await prisma.adminUser.findUnique({ where: { username } });
if (existing) {
  console.log(`[seed] admin user exists: ${username}`);
  process.exit(0);
}

await prisma.adminUser.create({
  data: {
    username,
    passwordHash: hash,
    role: "SUPERADMIN"
  }
});

console.log(`[seed] created admin user: ${username}`);
