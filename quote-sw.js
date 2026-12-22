// Keeps a copy of the quote app so it opens without reception. The network always comes first for the page
// itself, so a new version is never held back. Quotes and clients are not here: they are in localStorage.
const CACHE = "sadrone-quote-1";
const isBuildFile = (url) => url.pathname.startsWith("/_next/static/"); // the name changes with the content

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("message", (e) => {
  const keep = Array.isArray(e.data?.keep) ? e.data.keep.filter((u) => new URL(u).origin === self.location.origin) : [];
  if (!keep.length) return;
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const have = new Set((await cache.keys()).map((r) => r.url));
    const done = await Promise.all(keep.map(async (u) => {
      if (have.has(u) && isBuildFile(new URL(u))) return true;
      const res = await fetch(u).catch(() => null);
      if (res?.ok) await cache.put(u, res);
      return !!res?.ok;
    }));
    // drop files of older versions only once everything the current one needs is stored
    if (done.every(Boolean)) for (const r of await cache.keys()) if (!keep.includes(r.url)) await cache.delete(r);
  })());
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== self.location.origin) return;
  if (isBuildFile(url)) {
    e.respondWith(caches.match(e.request, { ignoreVary: true }).then((hit) => hit || fetch(e.request)));
  } else {
    e.respondWith(fetch(e.request).catch(async () => (await caches.match(e.request, { ignoreSearch: true, ignoreVary: true })) || Response.error()));
  }
});
