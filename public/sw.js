// Keeps the app itself available offline. Stories always come from the network; saved ones live in localStorage.
const CACHE = 'app-v1'
const LIMIT = 120

async function store(request, response) {
  // Missing files fall back to index.html with a 200, so never keep HTML under an asset's name.
  const html = response.headers.get('content-type')?.includes('text/html')
  if (!response.ok || (html && request !== '/')) return
  const cache = await caches.open(CACHE)
  await cache.put(request, response)
  const keys = await cache.keys()
  // Oldest first. The page itself is rewritten on every visit, so it stays.
  const old = keys.filter((k) => new URL(k.url).pathname !== '/')
  await Promise.all(old.slice(0, Math.max(0, old.length - LIMIT)).map((k) => cache.delete(k)))
}
async function keepPage(response) {
  const html = await response.clone().text()
  await store('/', response)
  const cache = await caches.open(CACHE)
  for (const [path] of html.matchAll(/\/assets\/[^"']+/g))
    if (!(await cache.match(path))) await store(path, await fetch(path))
}

self.addEventListener('install', (event) => {
  self.skipWaiting()
  event.waitUntil(fetch('/').then(keepPage))
})
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((n) => n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  )
})
self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== location.origin) return
  if (request.mode === 'navigate') {
    // Feeds and API responses opened in a tab are not the app.
    if (/^\/(api\/|mcp$|.*\.\w+$)/.test(url.pathname)) return
    event.respondWith(
      fetch(request)
        .then((response) => {
          // Pages carry their own stories, so only the home page is kept as the offline copy.
          if (response.ok && url.pathname === '/') event.waitUntil(keepPage(response.clone()).catch(() => {}))
          return response
        })
        .catch(async () => (await caches.match('/')) || Response.error()),
    )
  } else if (/^\/(assets|marks)\//.test(url.pathname)) {
    event.respondWith(
      caches.match(request).then((hit) => {
        const fresh = () =>
          fetch(request).then((response) => {
            event.waitUntil(store(request, response.clone()).catch(() => {}))
            return response
          })
        // Asset names change with their content. Marks do not, so refresh those in the background.
        if (hit && url.pathname.startsWith('/marks/')) event.waitUntil(fresh().catch(() => {}))
        return hit || fresh()
      }),
    )
  }
})
