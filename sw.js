const base = self.registration.scope;
const prefix = 'attendance-icons:' + base + ':';
const version = prefix + '1';
const icons = new Set(['icon-192.png', 'icon-512.png', 'maskable-512.png',
  'apple-touch-icon.png', 'favicon.png'].map(name => new URL(name, base).href));

// Let open tabs finish their work before a new worker takes over.
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== version) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

async function icon(request) {
  try {
    const response = await fetch(request, {cache:'no-cache'});
    if (response.status === 200 && !response.redirected &&
        response.headers.get('content-type')?.startsWith('image/png')) {
      try { await (await caches.open(version)).put(request, response.clone()); }
      catch { /* A quota error should not prevent loading the icon. */ }
    }
    return response;
  } catch (error) {
    return (await caches.match(request, {cacheName:version})) || Response.error();
  }
}

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || !req.url.startsWith(base) || req.headers.has('authorization')) return;
  if (req.mode === 'navigate') {
    event.respondWith(fetch(req, {cache:'no-store'}).catch(() => new Response(
      `<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8">
      <meta name="viewport" content="width=device-width,initial-scale=1">
      <title>إدارة المعمل</title>
      <body style="background:#f3f6fa;color:#101c2d;font:17px/1.8 Tahoma,sans-serif;text-align:center;padding:15vh 6%">
      <h2>تعذّر الاتصال بالمعمل</h2><p>يتطلب عرض أحدث جدول اتصالاً بالإنترنت.</p>
      <button style="background:#0e6958;color:white;border:0;border-radius:12px;padding:14px 28px;font:inherit" onclick="location.reload()">إعادة المحاولة</button></body></html>`,
      {status:503, headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}}
    )));
  } else if (icons.has(req.url)) {
    event.respondWith(icon(req));
  }
});
