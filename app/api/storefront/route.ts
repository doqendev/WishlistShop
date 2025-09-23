export async function POST(req: Request) {
  const body = await req.json();
  const res = await fetch(`https://${process.env.SHOP_DOMAIN}/api/2025-07/graphql.json`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Shopify-Storefront-Access-Token': process.env.STOREFRONT_TOKEN!,
    },
    body: JSON.stringify(body),
  });
  return new Response(await res.text(), { status: res.status, headers: { 'Content-Type': 'application/json' } });
}
