// Serve repeat GETs from this Cloudflare location's cache so they do not read D1.
export async function cached(
  req: Request,
  ctx: ExecutionContext,
  seconds: number,
  make: () => Promise<Response>,
): Promise<Response> {
  if (req.method !== 'GET') return make()
  const cache = (caches as unknown as { default: Cache }).default
  const hit = await cache.match(req)
  // On a hit, the zone's Browser Cache TTL replaces max-age (four hours by default), so set it again.
  const res = hit ? new Response(hit.body, hit) : await make()
  res.headers.set('Cache-Control', 'public, max-age=' + seconds)
  if (hit) return res
  ctx.waitUntil(cache.put(req, res.clone()))
  return res
}
