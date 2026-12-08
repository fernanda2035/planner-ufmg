/* Service worker do Planner UFMG (gerado no build a partir de sw/sw.template.js).
 *
 * Guarda em cache SÓ os arquivos do app (HTML, JS, CSS, ícones, manifest), pela lista
 * explícita abaixo. Nada de dados: o estado fica no localStorage, os mapas de oferta no
 * IndexedDB, e os PDFs são lidos direto do arquivo escolhido, sem passar pela rede.
 * Pedidos para outros sites (Supabase, Google Fonts) nunca passam por aqui.
 */
const VERSION = '__VERSION__';
const PRECACHE = __PRECACHE__;
const CACHE = 'planner-app-' + VERSION;
const APP_FILES = new Set(PRECACHE);

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('planner-app-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Páginas: rede primeiro (pega versão nova), cache só sem internet.
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).catch(() => caches.match('/index.html', { cacheName: CACHE })));
    return;
  }
  // Arquivos do app: cache primeiro. Qualquer outra coisa vai direto para a rede, sem guardar.
  if (APP_FILES.has(url.pathname)) {
    e.respondWith(caches.match(url.pathname, { cacheName: CACHE }).then((hit) => hit || fetch(req)));
  }
});
