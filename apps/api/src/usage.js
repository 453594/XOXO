import { ymdUTC } from "./lib.js";

export async function getSecondsUsedToday(prisma, userId) {
  const row = await prisma.watchUsageDaily.findUnique({
    where: { userId_dateYmd: { userId, dateYmd: ymdUTC() } }
  });
  return row?.secondsUsed ?? 0;
}

export async function canWatchNow(prisma, userId, limitSeconds) {
  const used = await getSecondsUsedToday(prisma, userId);
  return used < limitSeconds;
}

export async function addWatchSeconds(prisma, userId, seconds) {
  const dateYmd = ymdUTC();
  await prisma.watchUsageDaily.upsert({
    where: { userId_dateYmd: { userId, dateYmd } },
    create: { userId, dateYmd, secondsUsed: seconds },
    update: { secondsUsed: { increment: seconds } }
  });
}
