import { prisma } from "@/lib/prisma";

export async function publicMakeExists(slug: string) {
  const make = await prisma.make.findUnique({ where: { slug }, select: { id: true } });
  return Boolean(make);
}
