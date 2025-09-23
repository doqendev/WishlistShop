import { verifyProxy, getProxyContext } from '@/lib/verifyProxy';
import { prisma } from '@/lib/prisma';
import { makeToken } from '@/lib/token';

export async function GET(req: Request) {
  if (!verifyProxy(req.url, process.env.SHOPIFY_API_SECRET!)) {
    return new Response('Unauthorized', { status: 401 });
  }
  const { shop, customerId } = getProxyContext(req.url);

  let user = await prisma.appUser.findFirst({ where: { shop, customerGid: customerId ?? undefined } });
  if (!user) {
    user = await prisma.appUser.create({ data: { shop, customerGid: customerId ?? undefined } });
  }

  let list = await prisma.wishlist.findFirst({ where: { ownerId: user.id, shop }, include: { items: true } });
  if (!list) {
    list = await prisma.wishlist.create({
      data: { ownerId: user.id, shop, shareToken: makeToken() },
      include: { items: true },
    });
  }

  return Response.json({ list });
}
