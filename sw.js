// Service Worker: hält die ganze App offline bereit. Rezepte liegen in IndexedDB und werden hier nie angefasst.
const CACHE = 'app-b5e120a7ecea';
const DATEIEN = ["./","./css/stil.css","./index.html","./js/app.js","./js/bilder.js","./js/daten.js","./js/editor.js","./js/einkauf.js","./js/einstellungen.js","./js/importieren.js","./js/kern.js","./js/modell.js","./js/parser.js","./js/pdf.js","./js/platzhalter.js","./js/rezept.js","./js/sicherung.js","./js/uebersicht.js","./js/zutaten.js","./lib/fflate.js","./lib/pdf.min.js","./lib/pdf.worker.min.js","./manifest.webmanifest","./schrift/bricolage.woff2","./schrift/figtree.woff2","./symbole/symbol-192.png","./symbole/symbol-512.png","./symbole/symbol-maskable-512.png"];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(DATEIEN.map(u => new Request(u, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith('app-') && k !== CACHE) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener('message', e => { if (e.data === 'jetzt') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (u.origin !== location.origin) return;
  if (r.method === 'POST' && u.pathname.endsWith('/teilen')) { e.respondWith(nimmGeteiltes(r)); return; }
  if (r.method !== 'GET') return;
  e.respondWith((async () => { const c = await caches.open(CACHE); return (r.mode === 'navigate' ? await c.match('./index.html') : await c.match(r, { ignoreSearch: true })) || fetch(r); })());
});
async function nimmGeteiltes(r) {
  try {
    const d = await r.formData(), c = await caches.open('geteilt'); for (const k of await c.keys()) await c.delete(k);
    let i = 0; for (const f of d.getAll('pdf')) if (f instanceof File && f.size) await c.put(`./geteilt/${i++}`, new Response(f, { headers: { 'x-name': encodeURIComponent(f.name) } }));
    const t = ['title', 'text', 'url'].map(k => d.get(k)).filter(x => typeof x === 'string' && x).join('\n'); if (!i && t) await c.put('./geteilt/text', new Response(t));
  } catch (e) { console.error(e); }
  return Response.redirect('./#/geteilt', 303);
}
