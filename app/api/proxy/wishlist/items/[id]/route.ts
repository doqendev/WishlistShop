import { verifyProxy } from '@/lib/verifyProxy';
import { prisma } from '@/lib/prisma';

export async function DELETE(req: Request, { params }: { params: { id: string } }) {
  if (!verifyProxy(req.url, process.env.SHOPIFY_API_SECRET!)) {
    return new Response('Unauthorized', { status: 401 });
  }
  await prisma.wishlistItem.delete({ where: { id: params.id } }).catch(() => {});
  return Response.json({ ok: true });
}
