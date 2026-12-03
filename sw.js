// Decrypts the locked site files in the browser after the password is entered.
const DB = 'eme-lock', STORE = 'k';
const TYPES = { html: 'text/html; charset=utf-8', css: 'text/css', js: 'text/javascript', svg: 'image/svg+xml',
  png: 'image/png', jpg: 'image/jpeg', woff2: 'font/woff2', mp3: 'audio/mpeg', pdf: 'application/pdf', txt: 'text/plain; charset=utf-8' };
const BASE = new URL('./', self.location).pathname;   // e.g. /repo/

function idb() {
  return new Promise((res, rej) => { const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
}
async function getKey() {
  const db = await idb();
  return new Promise(res => { const q = db.transaction(STORE).objectStore(STORE).get('key'); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); });
}
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(BASE)) return;
  let rel = url.pathname.slice(BASE.length);
  if (rel === 'sw.js' || rel.startsWith('enc/') || rel === 'robots.txt') return;
  if (rel === '' || rel.endsWith('/')) rel += 'index.html';
  e.respondWith((async () => {
    const key = await getKey();
    if (!key) return fetch(e.request);                 // locked: server gives the login page
    const r = await fetch(BASE + 'enc/' + rel + '.bin', { cache: 'no-cache' });
    if (!r.ok) return new Response('Not found', { status: 404 });
    const buf = new Uint8Array(await r.arrayBuffer());
    let plain;
    try { plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.slice(0, 12) }, key, buf.slice(12)); }
    catch (err) { return fetch(e.request); }
    const ext = rel.split('.').pop().toLowerCase();
    return new Response(plain, { status: 200, headers: { 'Content-Type': TYPES[ext] || 'application/octet-stream', 'Cache-Control': 'no-store' } });
  })());
});
