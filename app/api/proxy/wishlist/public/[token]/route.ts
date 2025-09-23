import { prisma } from '@/lib/prisma';

export async function GET(_req: Request, { params }: { params: { token: string } }) {
  const list = await prisma.wishlist.findFirst({ where: { shareToken: params.token, isPublic: true }, include: { items: true } });
  if (!list) return new Response('Not found', { status: 404 });
  return Response.json({ list });
}
