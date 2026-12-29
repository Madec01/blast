const prefix = 'blast:' + self.registration.scope + ':'
const cacheId = prefix + '1.0.0'
const files = [
  './',
  './index.html',
  './style.css',
  './manifest.webmanifest',
  ...'engine matches levels grid audio save main icons input render'
    .split(' ')
    .map((m) => './src/' + m + '.js'),
  ...'blast.svg g0.png g1.png g2.png g3.png g4.png g5.png icon-192.png icon-512.png portrait.webp garden.webp sunset.webp stars.webp ui.ttf music.mp3'
    .split(' ')
    .map((a) => './public/' + a),
]
self.oninstall = (e) =>
  e.waitUntil(
    caches
      .open(cacheId)
      .then((c) =>
        c.addAll(files.map((f) => new Request(f, { cache: 'reload' }))),
      ),
  )
self.onactivate = (e) =>
  e.waitUntil(
    (async () => {
      for (const id of await caches.keys())
        if (id.startsWith(prefix) && id !== cacheId) await caches.delete(id)
      await clients.claim()
    })(),
  )
self.onfetch = (e) => {
  const req = e.request
  if (req.method !== 'GET' || !req.url.startsWith(self.registration.scope))
    return
  e.respondWith(
    (async () => {
      const cache = await caches.open(cacheId)
      const hit = await cache.match(req, {
        ignoreSearch: true,
        ignoreVary: true,
      })
      if (!hit) return fetch(req)
      const range = req.headers.get('range')?.match(/^bytes=(\d+)-(\d*)$/)
      if (!range) return hit
      const blob = await hit.blob(),
        start = Number(range[1]),
        end = Math.min(blob.size - 1, Number(range[2] || blob.size - 1))
      if (start > end) return new Response(null, { status: 416 })
      return new Response(blob.slice(start, end + 1), {
        status: 206,
        headers: {
          'Content-Range': 'bytes ' + start + '-' + end + '/' + blob.size,
          'Content-Type': blob.type,
          'Accept-Ranges': 'bytes',
          'Content-Length': end - start + 1,
        },
      })
    })(),
  )
}
