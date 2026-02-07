export async function isVip(prisma, userId) {
  const vip = await prisma.userVip.findUnique({ where: { userId } });
  if (!vip) return false;
  return vip.vipUntil.getTime() > Date.now();
}
