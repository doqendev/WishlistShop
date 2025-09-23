import { verifyProxy, getProxyContext } from '@/lib/verifyProxy';
import { prisma } from '@/lib/prisma';
import { makeToken } from '@/lib/token';

export async function POST(req: Request) {
  if (!verifyProxy(req.url, process.env.SHOPIFY_API_SECRET!)) {
    return new Response('Unauthorized', { status: 401 });
  }
  const { shop, customerId } = getProxyContext(req.url);
  const { productGid, variantGid, wishlistId } = await req.json();

  let user = await prisma.appUser.findFirst({ where: { shop, customerGid: customerId ?? undefined } });
  if (!user) {
    user = await prisma.appUser.create({ data: { shop, customerGid: customerId ?? undefined } });
  }

  let list = wishlistId
    ? await prisma.wishlist.findUnique({ where: { id: wishlistId } })
    : await prisma.wishlist.findFirst({ where: { ownerId: user.id, shop } });

  if (!list) {
    list = await prisma.wishlist.create({ data: { ownerId: user.id, shop, shareToken: makeToken() } });
  }

  const item = await prisma.wishlistItem.upsert({
    where: { wishlistId_variantGid: { wishlistId: list.id, variantGid } },
    update: {},
    create: { wishlistId: list.id, variantGid, productGid },
  });

  return Response.json({ ok: true, item, listId: list.id });
}
